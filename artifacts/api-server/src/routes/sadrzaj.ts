// Zajednički sadržaj škole: ponude poduke, bilješke, buvljak, priče, volontiranje, izazovi, prijave.
// Svaka stavka sprema se kao JSON, vidljiva samo korisnicima iste škole.
import { Router } from "express";
import { db, pool, usersTable } from "@workspace/db";
import { and, eq, desc } from "drizzle-orm";
import { logger } from "../lib/logger";
import crypto from "crypto";

// Svaka promjena sadržaja škole povećava njezin broj verzije — klijenti tako jeftino provjeravaju ima li novosti
async function povecajVerziju(schoolId: number) {
  await pool.query(
    `INSERT INTO sadrzaj_verzija (school_id, verzija) VALUES ($1, 1)
     ON CONFLICT (school_id) DO UPDATE SET verzija = sadrzaj_verzija.verzija + 1`,
    [schoolId],
  );
}

const router = Router();

const VRSTE = ["ponude", "materijali", "razmjena", "price", "izazovi", "projekti", "prijave"];
const MAX_VELICINA = 3_500_000; // znakova po stavci (slike i datoteke uključene)

async function prijavljeni(req: any, res: any, next: any) {
  if (!req.session?.userId) return res.status(401).json({ greska: "Niste prijavljeni." });
  try {
    const [k] = await db.select().from(usersTable).where(eq(usersTable.id, req.session.userId)).limit(1);
    if (!k || !k.aktivan) return res.status(403).json({ greska: "Vaš račun nije aktivan." });
    req.korisnik = k;
    next();
  } catch (err) {
    logger.error(err, "Greška pri provjeri prijave");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
}

const jeDjelatnik = (k: any) => ["admin", "ravnatelj", "ucitelj"].includes(k.uloga);

// GET /api/sadrzaj/verzija — samo broj verzije (vrlo brzo)
router.get("/sadrzaj/verzija", prijavljeni, async (req: any, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT (SELECT verzija FROM sadrzaj_verzija WHERE school_id = $1) AS verzija,
              (SELECT count(*) FROM obavijesti WHERE user_id = $2 AND NOT procitana) AS obavijesti`,
      [req.korisnik.schoolId, req.korisnik.id],
    );
    res.setHeader("Cache-Control", "no-store");
    return res.json({ verzija: Number(rows[0]?.verzija ?? 0), obavijesti: Number(rows[0]?.obavijesti ?? 0) });
  } catch (err) {
    logger.error(err, "Greška pri provjeri verzije");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// GET /api/sadrzaj — sve vrste odjednom
router.get("/sadrzaj", prijavljeni, async (req: any, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT vrsta, podaci FROM sadrzaj WHERE school_id = $1 ORDER BY created_at DESC`,
      [req.korisnik.schoolId],
    );
    const ver = await pool.query(`SELECT verzija FROM sadrzaj_verzija WHERE school_id = $1`, [req.korisnik.schoolId]);
    const odgovor: Record<string, any> = { _verzija: Number(ver.rows[0]?.verzija ?? 0) };
    for (const v of VRSTE) odgovor[v] = [];
    for (const r of rows) if (Array.isArray(odgovor[r.vrsta])) odgovor[r.vrsta].push(r.podaci);
    return res.json(odgovor);
  } catch (err) {
    logger.error(err, "Greška pri dohvatu sadržaja");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// PUT /api/sadrzaj/:vrsta/:kljuc — spremi novu ili izmijenjenu stavku
router.put("/sadrzaj/:vrsta/:kljuc", prijavljeni, async (req: any, res) => {
  const { vrsta, kljuc } = req.params;
  if (!VRSTE.includes(vrsta)) return res.status(400).json({ greska: "Nepoznata vrsta sadržaja." });
  const podaci = req.body?.podaci;
  if (!podaci || typeof podaci !== "object") return res.status(400).json({ greska: "Nedostaju podaci." });
  const json = JSON.stringify(podaci);
  if (json.length > MAX_VELICINA) return res.status(413).json({ greska: "Datoteka ili slike su prevelike." });
  // Izazove smiju dodavati samo djelatnici; učenici ih samo označavaju završenima (izmjena postojećih)
  try {
    if (vrsta === "izazovi" && !jeDjelatnik(req.korisnik)) {
      const { rows } = await pool.query(`SELECT 1 FROM sadrzaj WHERE school_id=$1 AND vrsta=$2 AND kljuc=$3`, [req.korisnik.schoolId, vrsta, kljuc]);
      if (!rows.length) return res.status(403).json({ greska: "Izazove dodaju učitelji." });
    }
    await pool.query(
      `INSERT INTO sadrzaj (school_id, vrsta, kljuc, podaci, autor_id)
       VALUES ($1, $2, $3, $4::jsonb, $5)
       ON CONFLICT (school_id, vrsta, kljuc) DO UPDATE SET podaci = EXCLUDED.podaci, updated_at = now()`,
      [req.korisnik.schoolId, vrsta, String(kljuc).slice(0, 80), json, req.korisnik.id],
    );
    await povecajVerziju(req.korisnik.schoolId);
    return res.json({ ok: true });
  } catch (err) {
    logger.error(err, "Greška pri spremanju sadržaja");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// DELETE /api/sadrzaj/:vrsta/:kljuc — briše autor ili djelatnik škole
router.delete("/sadrzaj/:vrsta/:kljuc", prijavljeni, async (req: any, res) => {
  const { vrsta, kljuc } = req.params;
  if (!VRSTE.includes(vrsta)) return res.status(400).json({ greska: "Nepoznata vrsta sadržaja." });
  try {
    const { rows } = await pool.query(
      `SELECT autor_id, podaci FROM sadrzaj WHERE school_id=$1 AND vrsta=$2 AND kljuc=$3`,
      [req.korisnik.schoolId, vrsta, kljuc],
    );
    if (!rows.length) return res.json({ ok: true });
    if (rows[0].autor_id !== req.korisnik.id && !jeDjelatnik(req.korisnik)) {
      return res.status(403).json({ greska: "Ovu objavu može obrisati samo autor ili učitelj." });
    }
    await pool.query(`DELETE FROM sadrzaj WHERE school_id=$1 AND vrsta=$2 AND kljuc=$3`, [req.korisnik.schoolId, vrsta, kljuc]);
    // Kad djelatnik ukloni tuđu objavu (npr. zbog kršenja pravila), učeniku se oduzimaju bodovi dobiveni za nju
    const bodoviZaObjavu: Record<string, number> = { materijali: 12, razmjena: 10, price: 5 };
    const oduzmi = bodoviZaObjavu[vrsta];
    if (oduzmi && rows[0].autor_id && rows[0].autor_id !== req.korisnik.id) {
      const r = await pool.query(
        `UPDATE users SET bodovi = GREATEST(0, bodovi - $1) WHERE id = $2 AND school_id = $3 AND uloga = 'ucenik' RETURNING id`,
        [oduzmi, rows[0].autor_id, req.korisnik.schoolId],
      );
      if (r.rowCount) {
        const p = rows[0].podaci || {};
        const naziv = String((vrsta === "razmjena" ? p.predmet : vrsta === "price" ? p.naslov : (p.lekcija || p.predmet)) || "").slice(0, 60);
        const gdje: Record<string, string> = { ponude: "Učimo zajedno", materijali: "Bilješke", razmjena: "Buvljak", price: "Priče" };
        await pool.query(
          `INSERT INTO obavijesti (user_id, tekst) VALUES ($1, $2)`,
          [rows[0].autor_id, `Tvoja objava${naziv ? ` „${naziv}”` : ""} (${gdje[vrsta]}) uklonjena je zbog kršenja pravila. Oduzeto je ${oduzmi} bodova.`],
        );
      }
    }
    await povecajVerziju(req.korisnik.schoolId);
    return res.json({ ok: true });
  } catch (err) {
    logger.error(err, "Greška pri brisanju sadržaja");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// POST /api/datoteka — sprema sliku ili datoteku (šalje se kao data URL), vraća adresu za prikaz
const DOPUSTENE = /^(image\/(jpeg|png|gif|webp)|application\/pdf|text\/plain|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/;
router.post("/datoteka", prijavljeni, async (req: any, res) => {
  const dataUrl = String(req.body?.dataUrl || "");
  const m = dataUrl.match(/^data:([^;,]+);base64,(.+)$/);
  if (!m || !DOPUSTENE.test(m[1])) return res.status(400).json({ greska: "Ova vrsta datoteke nije dopuštena." });
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 2_700_000) return res.status(413).json({ greska: "Datoteka je prevelika (najviše 2,5 MB)." });
  try {
    const id = crypto.randomBytes(16).toString("hex");
    await pool.query(`INSERT INTO datoteke (id, school_id, vrsta, podaci, autor_id) VALUES ($1, $2, $3, $4, $5)`,
      [id, req.korisnik.schoolId, m[1], buf, req.korisnik.id]);
    return res.json({ url: `/api/datoteka/${id}` });
  } catch (err) {
    logger.error(err, "Greška pri spremanju datoteke");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// GET /api/datoteka/:id — prikaz datoteke (samo korisnicima iste škole); preglednik je pamti
router.get("/datoteka/:id", prijavljeni, async (req: any, res) => {
  try {
    const { rows } = await pool.query(`SELECT vrsta, podaci FROM datoteke WHERE id = $1 AND school_id = $2`, [String(req.params.id), req.korisnik.schoolId]);
    if (!rows.length) return res.status(404).end();
    res.setHeader("Content-Type", rows[0].vrsta);
    res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
    return res.end(rows[0].podaci);
  } catch (err) {
    logger.error(err, "Greška pri dohvatu datoteke");
    return res.status(500).end();
  }
});

// POST /api/bodovi — dodaje bodove prijavljenom korisniku
router.post("/bodovi", prijavljeni, async (req: any, res) => {
  if (req.korisnik.uloga !== "ucenik") return res.json({ bodovi: 0 }); // bodove skupljaju samo učenici
  const n = Number(req.body?.bodovi);
  // Negativni bodovi oduzimaju se kad učenik obriše svoju objavu (bodovi ne idu ispod nule)
  if (!Number.isInteger(n) || n === 0 || n < -60 || n > 60) return res.status(400).json({ greska: "Neispravan broj bodova." });
  try {
    const { rows } = await pool.query(`UPDATE users SET bodovi = GREATEST(0, bodovi + $1) WHERE id = $2 RETURNING bodovi`, [n, req.korisnik.id]);
    return res.json({ bodovi: rows[0]?.bodovi ?? req.korisnik.bodovi });
  } catch (err) {
    logger.error(err, "Greška pri dodavanju bodova");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// POST /api/bodovi/dodijeli — učitelj dodjeljuje bodove učeniku (npr. za volontiranje)
router.post("/bodovi/dodijeli", prijavljeni, async (req: any, res) => {
  if (!jeDjelatnik(req.korisnik)) return res.status(403).json({ greska: "Bodove dodjeljuju učitelji." });
  const n = Number(req.body?.bodovi);
  const ime = String(req.body?.ime || "").trim();
  if (!Number.isInteger(n) || n < 1 || n > 100 || !ime) return res.status(400).json({ greska: "Neispravni podaci." });
  try {
    const { rows } = await pool.query(
      `UPDATE users SET bodovi = bodovi + $1
       WHERE school_id = $2 AND uloga = 'ucenik' AND (ime || ' ' || prezime) = $3
       RETURNING id`,
      [n, req.korisnik.schoolId, ime],
    );
    return res.json({ azurirano: rows.length });
  } catch (err) {
    logger.error(err, "Greška pri dodjeli bodova");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// POST /api/instrukcije/potvrda — administrator potvrđuje (ili poništava) održane instrukcije;
// pomagaču se dodjeljuju (ili oduzimaju) bodovi i šalje obavijest
router.post("/instrukcije/potvrda", prijavljeni, async (req: any, res) => {
  const k = req.korisnik;
  if (k.uloga !== "admin" && k.uloga !== "ravnatelj") return res.status(403).json({ greska: "Samo administrator potvrđuje instrukcije." });
  const odrzano = !!req.body?.odrzano;
  const opis = String(req.body?.opis || "").slice(0, 120);
  const primatelji: [number, number, string][] = [];
  const pomagacId = Number(req.body?.pomagacId), ucenikId = Number(req.body?.ucenikId);
  if (Number.isInteger(pomagacId)) primatelji.push([pomagacId, 10, "Hvala što pomažeš!"]);
  if (Number.isInteger(ucenikId) && ucenikId !== pomagacId) primatelji.push([ucenikId, 5, "Bravo što učiš!"]);
  if (!primatelji.length) return res.status(400).json({ greska: "Neispravni podaci." });
  try {
    let azurirano = 0;
    for (const [id, b, poruka] of primatelji) {
      const { rows } = await pool.query(
        `UPDATE users SET bodovi = GREATEST(0, bodovi + $1) WHERE id = $2 AND school_id = $3 AND uloga = 'ucenik' RETURNING id`,
        [odrzano ? b : -b, id, k.schoolId],
      );
      azurirano += rows.length;
      if (rows.length && odrzano) {
        await pool.query(`INSERT INTO obavijesti (user_id, tekst, vrsta) VALUES ($1, $2, 'pohvala')`,
          [id, `Instrukcije${opis ? ` (${opis})` : ""} potvrđene su kao održane. Dobio/la si ${b} bodova. ${poruka}`]);
      }
    }
    return res.json({ azurirano });
  } catch (err) {
    logger.error(err, "Greška pri potvrdi instrukcija");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// GET /api/ljestvica — najboljih 50 u školi
router.get("/ljestvica", prijavljeni, async (req: any, res) => {
  try {
    const lista = await db
      .select({ id: usersTable.id, ime: usersTable.ime, prezime: usersTable.prezime, razred: usersTable.razred, bodovi: usersTable.bodovi, avatar: usersTable.avatar, uloga: usersTable.uloga })
      .from(usersTable)
      .where(and(eq(usersTable.schoolId, req.korisnik.schoolId), eq(usersTable.aktivan, true), eq(usersTable.uloga, "ucenik")))
      .orderBy(desc(usersTable.bodovi))
      .limit(50);
    return res.json({ ljestvica: lista.filter(k => k.ime) });
  } catch (err) {
    logger.error(err, "Greška pri dohvatu ljestvice");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// PUT /api/avatar — korisnik bira avatar (emoji) ili, ako je djelatnik, fotografiju
export const AVATARI = ["🦊","🐼","🐨","🦁","🐯","🐸","🐙","🦉","🐢","🐝","🦄","🐬","🐧","🐶","🐱","🐰","🌻","⚽","🏀","🎨","🎸","🚀","📚","🔬","🌍","⭐","🌈","🎮"];
router.put("/avatar", prijavljeni, async (req: any, res) => {
  const avatar = req.body?.avatar == null ? "" : String(req.body.avatar);
  try {
    if (avatar && !AVATARI.includes(avatar)) {
      const m = avatar.match(/^\/api\/datoteka\/([a-f0-9]{32})$/);
      if (!m) return res.status(400).json({ greska: "Neispravan avatar." });
      if (req.korisnik.uloga === "ucenik") return res.status(403).json({ greska: "Učenici biraju jedan od ponuđenih avatara." });
      const { rows } = await pool.query(`SELECT 1 FROM datoteke WHERE id=$1 AND school_id=$2`, [m[1], req.korisnik.schoolId]);
      if (!rows.length) return res.status(400).json({ greska: "Fotografija nije pronađena." });
    }
    await pool.query(`UPDATE users SET avatar=$1 WHERE id=$2`, [avatar, req.korisnik.id]);
    return res.json({ avatar });
  } catch (err) {
    logger.error(err, "Greška pri spremanju avatara");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// GET /api/obavijesti — nepročitane obavijesti prijavljenog korisnika (nakon dohvaćanja označavaju se pročitanima)
router.get("/obavijesti", prijavljeni, async (req: any, res) => {
  try {
    const { rows } = await pool.query(
      `UPDATE obavijesti SET procitana = true WHERE user_id = $1 AND NOT procitana RETURNING id, tekst, vrsta, created_at`,
      [req.korisnik.id],
    );
    return res.json({ obavijesti: rows });
  } catch (err) {
    logger.error(err, "Greška pri dohvatu obavijesti");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

// POST /api/prihvati-uvjete — korisnik potvrđuje pravila i izjavu o privatnosti
router.post("/prihvati-uvjete", prijavljeni, async (req: any, res) => {
  try {
    await pool.query(`UPDATE users SET prihvatio_uvjete = now() WHERE id = $1`, [req.korisnik.id]);
    return res.json({ ok: true });
  } catch (err) {
    logger.error(err, "Greška pri prihvaćanju uvjeta");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
});

export default router;
