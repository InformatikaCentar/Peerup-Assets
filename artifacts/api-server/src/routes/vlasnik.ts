import crypto from "crypto";
import { Router } from "express";
import { db, pool, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../lib/logger";

// Pozivni kodovi za registraciju škola (pilot). Vidi ih i njima upravlja samo vlasnica aplikacije,
// prepoznata po email adresi iz postavke VLASNIK_EMAIL na Vercelu. Ostali administratori ne vide ništa.
const router = Router();

export const vlasnikEmail = () =>
  (process.env.VLASNIK_EMAIL || process.env.UPOZORENJE_EMAIL || "").trim().toLowerCase();
export const pozivniKodObavezan = () => !!vlasnikEmail() && process.env.POZIVNI_KODOVI !== "ne";

async function samoVlasnik(req: any, res: any, next: any) {
  const email = vlasnikEmail();
  if (!req.session?.userId || !email) return res.status(404).json({ greska: "Nije pronađeno." });
  try {
    const [k] = await db.select({ email: usersTable.email, aktivan: usersTable.aktivan, uloga: usersTable.uloga })
      .from(usersTable).where(eq(usersTable.id, req.session.userId)).limit(1);
    if (!k || !k.aktivan || (k.email || "").toLowerCase() !== email || (k.uloga !== "admin" && k.uloga !== "ravnatelj")) {
      return res.status(404).json({ greska: "Nije pronađeno." });
    }
    next();
  } catch (err) {
    logger.error(err, "Greška pri provjeri vlasnika");
    return res.status(500).json({ greska: "Interna greška servera." });
  }
}

function noviKod() {
  const znakovi = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let s = "";
  for (const b of crypto.randomBytes(6)) s += znakovi[b % znakovi.length];
  return `PILOT-${s}`;
}

router.get("/vlasnik/status", samoVlasnik, (_req, res) => {
  res.json({ vlasnik: true, pozivniKodObavezan: pozivniKodObavezan() });
});

router.get("/vlasnik/kodovi", samoVlasnik, async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT p.kod, p.napomena, p.created_at, p.iskoristen_at, s.naziv AS skola,
            (SELECT count(*) FROM users u WHERE u.school_id = s.id AND u.aktivan) AS korisnika
       FROM pozivni_kodovi p LEFT JOIN schools s ON s.id = p.iskoristen_skola_id
      ORDER BY p.created_at DESC`,
  );
  const { rows: z } = await pool.query(
    `SELECT (SELECT count(*) FROM schools s WHERE EXISTS (SELECT 1 FROM users u WHERE u.school_id = s.id)) AS skole,
            (SELECT count(*) FROM users WHERE aktivan) AS korisnici`,
  );
  res.json({ kodovi: rows, ukupno: { skole: Number(z[0].skole), korisnici: Number(z[0].korisnici) } });
});

router.get("/vlasnik/skole", samoVlasnik, async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT s.id, s.naziv, s.sifra_skole, s.created_at,
            (SELECT count(*) FROM users u WHERE u.school_id = s.id AND u.aktivan) AS korisnika,
            (SELECT string_agg(u.email, ', ') FROM users u WHERE u.school_id = s.id AND u.uloga IN ('admin','ravnatelj')) AS administratori,
            (SELECT p.kod FROM pozivni_kodovi p WHERE p.iskoristen_skola_id = s.id LIMIT 1) AS pozivni_kod
       FROM schools s
      WHERE EXISTS (SELECT 1 FROM users u WHERE u.school_id = s.id)
      ORDER BY s.created_at`,
  );
  res.json({ skole: rows });
});

// DELETE /api/vlasnik/skole/:id — trajno briše školu (npr. testnu) sa svim korisnicima i objavama. Vlastitu školu nije moguće obrisati.
router.delete("/vlasnik/skole/:id", samoVlasnik, async (req: any, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ greska: "Neispravna škola." });
  if (id === req.session.schoolId) return res.status(400).json({ greska: "Ne možeš obrisati vlastitu školu." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(`SELECT naziv FROM schools WHERE id = $1`, [id]);
    if (!rows.length) { await client.query("ROLLBACK"); return res.status(404).json({ greska: "Škola nije pronađena." }); }
    await client.query(`DELETE FROM sadrzaj WHERE school_id = $1`, [id]);
    await client.query(`DELETE FROM datoteke WHERE school_id = $1`, [id]);
    await client.query(`DELETE FROM sadrzaj_verzija WHERE school_id = $1`, [id]);
    await client.query(`UPDATE pozivni_kodovi SET iskoristen_skola_id = NULL WHERE iskoristen_skola_id = $1`, [id]);
    await client.query(`DELETE FROM obavijesti WHERE user_id IN (SELECT id FROM users WHERE school_id = $1)`, [id]);
    await client.query(`DELETE FROM password_reset_tokens WHERE user_id IN (SELECT id FROM users WHERE school_id = $1)`, [id]);
    await client.query(`DELETE FROM users WHERE school_id = $1`, [id]);
    await client.query(`DELETE FROM schools WHERE id = $1`, [id]);
    await client.query("COMMIT");
    logger.info({ schoolId: id }, "Vlasnica obrisala školu");
    return res.json({ ok: true, naziv: rows[0].naziv });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    logger.error(err, "Greška pri brisanju škole");
    return res.status(500).json({ greska: "Školu nije moguće obrisati." });
  } finally {
    client.release();
  }
});

router.post("/vlasnik/kodovi", samoVlasnik, async (req, res) => {
  const napomena = String(req.body?.napomena || "").trim().slice(0, 120) || null;
  for (let i = 0; i < 5; i++) {
    const kod = noviKod();
    const r = await pool.query(
      `INSERT INTO pozivni_kodovi (kod, napomena) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING kod`,
      [kod, napomena],
    );
    if (r.rowCount) return res.status(201).json({ kod, napomena });
  }
  return res.status(500).json({ greska: "Kod nije moguće stvoriti. Pokušaj ponovno." });
});

router.delete("/vlasnik/kodovi/:kod", samoVlasnik, async (req, res) => {
  const r = await pool.query(`DELETE FROM pozivni_kodovi WHERE kod = $1 AND iskoristen_at IS NULL`, [req.params.kod]);
  if (!r.rowCount) return res.status(400).json({ greska: "Iskorišteni kod nije moguće obrisati." });
  return res.json({ ok: true });
});

export default router;
