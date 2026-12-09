import { Router } from "express";
import { db } from "@workspace/db";
import { schoolsTable, usersTable } from "@workspace/db";
import { eq, and, or, sql } from "drizzle-orm";
import { pozivniKodObavezan, vlasnikEmail } from "./vlasnik";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { pool } from "@workspace/db";
import { logger } from "../lib/logger";
import { sendResetEmail } from "../lib/mailer";

const router = Router();

// Provjera kontrolne znamenke OIB-a (ISO 7064, MOD 11,10)
function ispravanOib(oib: string): boolean {
  if (!/^\d{11}$/.test(oib)) return false;
  let a = 10;
  for (let i = 0; i < 10; i++) {
    a = (a + Number(oib[i])) % 10;
    if (a === 0) a = 10;
    a = (a * 2) % 11;
  }
  let kontrola = 11 - a;
  if (kontrola === 10) kontrola = 0;
  return kontrola === Number(oib[10]);
}

// Registracija administratora dopuštena je samo sa službenom CARNET adresom
function skolskiEmail(email: string): boolean {
  return /^[^\s@]+@skole\.hr$/i.test(email.trim());
}

// GET /api/auth/pilot — treba li pozivni kod za registraciju škole
router.get("/pilot", (_req, res) => {
  res.json({ pozivniKodObavezan: pozivniKodObavezan(), kontakt: pozivniKodObavezan() ? vlasnikEmail() : null });
});

// POST /api/auth/register-school
// Registracija nove škole — provjerava format OIB-a i šifre škole, korisnik unosi naziv
router.post("/register-school", async (req, res) => {
  try {
    const { oib, sifra_skole, naziv_skole, admin_email, admin_password, admin_ime, admin_prezime, uloga_prikaz } = req.body;

    if (!oib || !sifra_skole || !naziv_skole || !admin_email || !admin_password || !admin_ime || !admin_prezime) {
      return res.status(400).json({ greska: "Sva polja su obavezna." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(admin_email.trim())) {
      return res.status(400).json({ greska: "Unesite valjanu email adresu." });
    }
    if (!/^\d{11}$/.test(oib.trim())) {
      return res.status(400).json({ greska: "OIB mora imati točno 11 znamenki." });
    }
    if (!ispravanOib(oib.trim())) {
      return res.status(400).json({ greska: "OIB nije ispravan. Provjerite jeste li ga točno prepisali." });
    }
    if (!skolskiEmail(admin_email)) {
      return res.status(400).json({ greska: "Školu je moguće registrirati samo sa službenom @skole.hr email adresom." });
    }
    if (!/^\d{2}-\d{3}-\d{3}$/.test(sifra_skole.trim())) {
      return res.status(400).json({ greska: "Šifra škole mora biti u obliku 00-000-000." });
    }
    if (admin_password.length < 8) {
      return res.status(400).json({ greska: "Lozinka mora imati najmanje 8 znakova." });
    }

    const cistiOib = oib.trim();
    const cistaSifra = sifra_skole.trim();

    // Pilot: registracija škole samo uz pozivni kod koji daje vlasnica aplikacije
    let pozivniKod: string | null = null;
    // Vlasnica aplikacije svoju školu može registrirati i bez koda
    if (pozivniKodObavezan() && admin_email.trim().toLowerCase() !== vlasnikEmail()) {
      pozivniKod = String(req.body.pozivni_kod || "").toUpperCase().match(/PILOT-[A-Z0-9]{6}/)?.[0] || null;
      if (!pozivniKod) {
        return res.status(403).json({ greska: "Za registraciju škole potreban je pozivni kod. PeerUp je trenutačno u pilot fazi." });
      }
      const { rows } = await pool.query(`SELECT iskoristen_at FROM pozivni_kodovi WHERE kod = $1`, [pozivniKod]);
      if (!rows.length) return res.status(403).json({ greska: "Pozivni kod nije ispravan. Provjeri je li točno prepisan." });
      if (rows[0].iskoristen_at) return res.status(403).json({ greska: "Ovaj pozivni kod već je iskorišten." });
    }
    const cistiEmail = admin_email.trim().toLowerCase();

    // Provjera je li email već u upotrebi
    const [postojeciEmail] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, cistiEmail))
      .limit(1);
    if (postojeciEmail) {
      return res.status(409).json({ greska: "Ova email adresa već je u upotrebi. Prijavite se ili upotrijebite drugu adresu." });
    }

    // Provjera je li škola već registrirana
    const [postojecaSkola] = await db
      .select()
      .from(schoolsTable)
      .where(eq(schoolsTable.oib, cistiOib))
      .limit(1);

    // Provjera je li škola s istom šifrom već registrirana (pod drugim OIB-om)
    const [istaSifra] = await db
      .select({ id: schoolsTable.id, oib: schoolsTable.oib })
      .from(schoolsTable)
      .where(eq(schoolsTable.sifraSkole, cistaSifra))
      .limit(1);
    if (istaSifra && istaSifra.oib !== cistiOib) {
      const [korisnikSifre] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.schoolId, istaSifra.id))
        .limit(1);
      if (korisnikSifre) {
        return res.status(409).json({ greska: "Škola s ovom šifrom već je registrirana. Prijavite se kao administrator ili provjerite šifru." });
      }
    }

    let napustenaSkolaId: number | null = null;
    if (postojecaSkola) {
      // Ako je škola ostala bez ijednog korisnika (prekinuta ranija registracija), dopusti ponovnu registraciju
      const [nekiKorisnik] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.schoolId, postojecaSkola.id))
        .limit(1);
      if (nekiKorisnik) {
        return res.status(409).json({ greska: "Ova škola je već registrirana. Prijavite se kao administrator." });
      }
      napustenaSkolaId = postojecaSkola.id;
    }

    // Hash lozinke
    const passwordHash = await bcrypt.hash(admin_password, 12);
    const dbUloga = (uloga_prikaz === "ravnatelj") ? "ravnatelj" : "admin";

    // Jedinstveni administratorski kod (cijela šifra škole + po potrebi nastavak)
    const kodBaza = `ADM-${cistaSifra.replace(/[^0-9]/g, "")}`;
    let adminKod = kodBaza;
    for (let i = 2; i < 100; i++) {
      const [zauzet] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.kod, adminKod))
        .limit(1);
      if (!zauzet) break;
      adminKod = `${kodBaza}-${i}`;
    }

    // Škola i administrator spremaju se zajedno — ako jedno ne uspije, ne sprema se ništa
    const { novaSkola, adminKorisnik } = await db.transaction(async (tx) => {
      if (pozivniKod) {
        const r: any = await tx.execute(sql`UPDATE pozivni_kodovi SET iskoristen_at = now() WHERE kod = ${pozivniKod} AND iskoristen_at IS NULL RETURNING kod`);
        if (!(r.rows ?? r).length) throw Object.assign(new Error("kod"), { kodIskoristen: true });
      }
      let skola;
      if (napustenaSkolaId !== null) {
        [skola] = await tx
          .update(schoolsTable)
          .set({ sifraSkole: cistaSifra, naziv: naziv_skole.trim(), verified: true })
          .where(eq(schoolsTable.id, napustenaSkolaId))
          .returning();
      } else {
        [skola] = await tx
          .insert(schoolsTable)
          .values({
            oib: cistiOib,
            sifraSkole: cistaSifra,
            naziv: naziv_skole.trim(),
            verified: true,
          })
          .returning();
      }

      const [admin] = await tx
        .insert(usersTable)
        .values({
          schoolId: skola.id,
          uloga: dbUloga,
          email: cistiEmail,
          passwordHash,
          kod: adminKod,
          ime: admin_ime.trim(),
          prezime: admin_prezime.trim(),
          firstLogin: false,
          aktivan: true,
          avatar: dbUloga === "ravnatelj" ? "🏛️" : "🛡️",
          prihvatioUvjete: new Date(),
        })
        .returning();

      if (pozivniKod) {
        await tx.execute(sql`UPDATE pozivni_kodovi SET iskoristen_skola_id = ${skola.id} WHERE kod = ${pozivniKod}`);
      }
      return { novaSkola: skola, adminKorisnik: admin };
    });

    req.session.userId = adminKorisnik.id;
    req.session.schoolId = novaSkola.id;

    logger.info({ schoolId: novaSkola.id, uloga_prikaz: uloga_prikaz ?? "ravnatelj", adminKod }, "Nova škola registrirana");

    return res.status(201).json({
      poruka: `Dobrodošli! Škola "${naziv_skole.trim()}" uspješno je registrirana.`,
      korisnik: {
        id: adminKorisnik.id,
        ime: adminKorisnik.ime,
        prezime: adminKorisnik.prezime,
        uloga: adminKorisnik.uloga,
        kod: adminKorisnik.kod,
        avatar: adminKorisnik.avatar,
        bodovi: adminKorisnik.bodovi,
        firstLogin: adminKorisnik.firstLogin,
        skolaNaziv: novaSkola.naziv,
        skolaId: novaSkola.id,
        prihvatioUvjete: true,
      },
    });
  } catch (err: any) {
    if (err?.kodIskoristen) return res.status(403).json({ greska: "Ovaj pozivni kod već je iskorišten." });
    logger.error(err, "Greška pri registraciji škole");
    return res.status(500).json({ greska: "Interna greška servera. Pokušajte ponovo." });
  }
});

// POST /api/auth/login
// Prijava admina s emailom i lozinkom
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ greska: "Email i lozinka su obavezni." });
    }

    const [korisnik] = await db
      .select()
      .from(usersTable)
      .where(and(
        eq(usersTable.email, email.trim().toLowerCase()),
        or(eq(usersTable.uloga, "admin"), eq(usersTable.uloga, "ravnatelj"))
      ))
      .limit(1);

    if (!korisnik || !korisnik.passwordHash) {
      return res.status(401).json({ greska: "Neispravan email ili lozinka." });
    }

    if (!korisnik.aktivan) {
      return res.status(403).json({ greska: "Vaš račun je deaktiviran. Obratite se administratoru." });
    }

    const tocna = await bcrypt.compare(password, korisnik.passwordHash);
    if (!tocna) {
      return res.status(401).json({ greska: "Neispravan email ili lozinka." });
    }

    const [skola] = await db
      .select()
      .from(schoolsTable)
      .where(eq(schoolsTable.id, korisnik.schoolId))
      .limit(1);

    req.session.userId = korisnik.id;
    req.session.schoolId = korisnik.schoolId;

    return res.json({
      korisnik: {
        id: korisnik.id,
        ime: korisnik.ime,
        prezime: korisnik.prezime,
        uloga: korisnik.uloga,
        kod: korisnik.kod,
        email: korisnik.email,
        avatar: korisnik.avatar,
        bodovi: korisnik.bodovi,
        firstLogin: korisnik.firstLogin,
        skolaNaziv: skola?.naziv ?? "",
        skolaId: korisnik.schoolId,
        prihvatioUvjete: !!korisnik.prihvatioUvjete,
      },
    });
  } catch (err) {
    logger.error(err, "Greška pri prijavi");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// POST /api/auth/login-code
// Prijava učenika ili učitelja s pristupnim kodom
router.post("/login-code", async (req, res) => {
  try {
    const { kod, ime, prezime } = req.body;
    if (!kod) {
      return res.status(400).json({ greska: "Pristupni kod je obavezan." });
    }

    // Ako je zalijepljen cijeli tekst (npr. "Kod: UCE-5-ABC123"), izdvoji samo kod
    const velikaSlova = String(kod).trim().toUpperCase();
    const pronadjen = velikaSlova.match(/\b(?:UCE|UCT|ADM)-[A-Z0-9-]+/);
    const kodNorm = pronadjen ? pronadjen[0].replace(/-+$/, "") : velikaSlova;
    const [korisnik] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.kod, kodNorm))
      .limit(1);

    if (!korisnik) {
      return res.status(404).json({ greska: "Neispravan pristupni kod. Provjeri kod koji si dobio/la od administratora." });
    }

    if (!korisnik.aktivan) {
      return res.status(403).json({ greska: "Vaš račun je deaktiviran. Obratite se administratoru škole." });
    }

    // Ako je prvi login — korisnik mora unijeti ime i prezime
    if (korisnik.firstLogin) {
      if (!ime || !prezime) {
        const [skolaInfo] = await db.select().from(schoolsTable).where(eq(schoolsTable.id, korisnik.schoolId)).limit(1);
        return res.status(200).json({
          firstLogin: true,
          kod: kodNorm,
          uloga: korisnik.uloga,
          razred: korisnik.razred,
          skolaNaziv: skolaInfo?.naziv ?? "",
          poruka: "Molimo unesite ime i prezime za postavljanje profila.",
        });
      }

      // Postavi ime i prezime te označi firstLogin = false
      const [azuriran] = await db
        .update(usersTable)
        .set({ ime: ime.trim(), prezime: prezime.trim(), firstLogin: false })
        .where(eq(usersTable.id, korisnik.id))
        .returning();

      const [skola] = await db.select().from(schoolsTable).where(eq(schoolsTable.id, korisnik.schoolId)).limit(1);

      req.session.userId = azuriran.id;
      req.session.schoolId = azuriran.schoolId;

      return res.json({
        korisnik: {
          id: azuriran.id,
          ime: azuriran.ime,
          prezime: azuriran.prezime,
          uloga: azuriran.uloga,
          kod: azuriran.kod,
          razred: azuriran.razred,
          avatar: azuriran.avatar,
          bodovi: azuriran.bodovi,
          firstLogin: false,
          skolaNaziv: skola?.naziv ?? "",
          skolaId: azuriran.schoolId,
          prihvatioUvjete: !!azuriran.prihvatioUvjete,
        },
      });
    }

    // Svaki sljedeći login: samo kod
    const [skola] = await db
      .select()
      .from(schoolsTable)
      .where(eq(schoolsTable.id, korisnik.schoolId))
      .limit(1);

    req.session.userId = korisnik.id;
    req.session.schoolId = korisnik.schoolId;

    return res.json({
      korisnik: {
        id: korisnik.id,
        ime: korisnik.ime,
        prezime: korisnik.prezime,
        uloga: korisnik.uloga,
        kod: korisnik.kod,
        razred: korisnik.razred,
        avatar: korisnik.avatar,
        bodovi: korisnik.bodovi,
        firstLogin: false,
        skolaNaziv: skola?.naziv ?? "",
        skolaId: korisnik.schoolId,
        prihvatioUvjete: !!korisnik.prihvatioUvjete,
      },
    });
  } catch (err) {
    logger.error(err, "Greška pri prijavi s kodom");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ poruka: "Odjavljeni ste." });
  });
});

// GET /api/auth/me
router.get("/me", async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ greska: "Niste prijavljeni." });
    }

    const [korisnik] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, req.session.userId))
      .limit(1);

    if (!korisnik) {
      req.session.destroy(() => {});
      return res.status(401).json({ greska: "Sesija istekla." });
    }

    const [skola] = await db
      .select()
      .from(schoolsTable)
      .where(eq(schoolsTable.id, korisnik.schoolId))
      .limit(1);

    return res.json({
      korisnik: {
        id: korisnik.id,
        ime: korisnik.ime,
        prezime: korisnik.prezime,
        uloga: korisnik.uloga,
        kod: korisnik.kod,
        email: korisnik.email,
        razred: korisnik.razred,
        avatar: korisnik.avatar,
        bodovi: korisnik.bodovi,
        firstLogin: korisnik.firstLogin,
        skolaNaziv: skola?.naziv ?? "",
        skolaId: korisnik.schoolId,
        prihvatioUvjete: !!korisnik.prihvatioUvjete,
      },
    });
  } catch (err) {
    logger.error(err, "Greška pri /me");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});


// Tablica za tokene za resetiranje lozinke (stvara se automatski ako ne postoji)
let resetTablicaSpremna = false;
async function osigurajResetTablicu() {
  if (resetTablicaSpremna) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token TEXT NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      used BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  resetTablicaSpremna = true;
}

// POST /api/auth/forgot-password
router.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ greska: "Email je obavezan." });
    await osigurajResetTablicu();

    const [korisnik] = await db
      .select()
      .from(usersTable)
      .where(and(
        eq(usersTable.email, email.trim().toLowerCase()),
        or(eq(usersTable.uloga, "admin"), eq(usersTable.uloga, "ravnatelj"))
      ))
      .limit(1);

    // Uvijek vrati OK (ne otkrivamo postoji li email)
    if (!korisnik) {
      return res.json({ poruka: "Ako email postoji u sustavu, poslali smo link za resetiranje." });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 sat

    await pool.query(
      `INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING`,
      [korisnik.id, token, expiresAt]
    );

    const frontendUrl = (process.env.FRONTEND_URL || "https://peerup-delta.vercel.app").replace(/\/+$/, "");
    const resetUrl = `${frontendUrl}/?reset=${token}`;

    const emailSent = await sendResetEmail(korisnik.email!, resetUrl, korisnik.ime || "Korisnik");

    logger.info({ userId: korisnik.id, emailSent }, "Zahtjev za reset lozinke");
    return res.json({ poruka: "Ako email postoji u sustavu, poslali smo link za resetiranje." });
  } catch (err) {
    logger.error(err, "Greška pri forgot-password");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// POST /api/auth/reset-password
router.post("/reset-password", async (req, res) => {
  try {
    const { token, nova_lozinka } = req.body;
    if (!token || !nova_lozinka) return res.status(400).json({ greska: "Token i nova lozinka su obavezni." });
    if (nova_lozinka.length < 8) return res.status(400).json({ greska: "Lozinka mora imati najmanje 8 znakova." });
    await osigurajResetTablicu();

    const { rows } = await pool.query(
      `SELECT * FROM password_reset_tokens WHERE token = $1 AND used = FALSE AND expires_at > NOW()`,
      [token]
    );

    if (!rows.length) {
      return res.status(400).json({ greska: "Link za resetiranje je istekao ili je već iskorišten." });
    }

    const resetRow = rows[0];
    const hash = await bcrypt.hash(nova_lozinka, 12);

    await db.update(usersTable)
      .set({ passwordHash: hash })
      .where(eq(usersTable.id, resetRow.user_id));

    await pool.query(
      `UPDATE password_reset_tokens SET used = TRUE WHERE id = $1`,
      [resetRow.id]
    );

    logger.info({ userId: resetRow.user_id }, "Lozinka resetirana");
    return res.json({ poruka: "Lozinka je uspješno promijenjena. Možete se prijaviti." });
  } catch (err) {
    logger.error(err, "Greška pri reset-password");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

export default router;
