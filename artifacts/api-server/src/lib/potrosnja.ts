import type { Request, Response, NextFunction } from "express";
import { pool } from "@workspace/db";
import { logger } from "./logger";
import { posaljiEmail } from "./mailer";

// Praćenje potrošnje besplatnih planova (Vercel: 1 milijun poziva mjesečno, Neon: 1 GB prostora).
// Kad se potrošnja približi granici, vlasniku aplikacije stiže email. Nitko drugi to ne vidi.

const GRANICA_POZIVA = 1_000_000;
const GRANICA_PROSTORA_MB = 1024;
const PRAG_POZIVA = Number(process.env.PRAG_POZIVA || 800_000);
const PRAG_PROSTORA_MB = Number(process.env.PRAG_PROSTORA_MB || 800);

let brojac = 0;
let zadnjeSpremanje = Date.now();
let provjerenoDana = "";

const danas = () => new Date().toISOString().slice(0, 10);
const mjesec = () => new Date().toISOString().slice(0, 7);

async function spremiBrojac() {
  const n = brojac;
  if (n === 0) return;
  brojac = 0;
  zadnjeSpremanje = Date.now();
  await pool.query(
    `INSERT INTO potrosnja (mjesec, pozivi) VALUES ($1, $2)
     ON CONFLICT (mjesec) DO UPDATE SET pozivi = potrosnja.pozivi + EXCLUDED.pozivi`,
    [mjesec(), n],
  );
}

async function dnevnaProvjera() {
  const dan = danas();
  if (provjerenoDana === dan) return;
  provjerenoDana = dan;
  // Samo jedan poziv dnevno smije napraviti provjeru (i kad radi više kopija poslužitelja)
  const { rows } = await pool.query(
    `INSERT INTO potrosnja (mjesec, pozivi, zadnja_provjera) VALUES ($1, 0, $2)
     ON CONFLICT (mjesec) DO UPDATE SET zadnja_provjera = EXCLUDED.zadnja_provjera
       WHERE potrosnja.zadnja_provjera IS DISTINCT FROM EXCLUDED.zadnja_provjera
     RETURNING pozivi, upozorenja`,
    [mjesec(), dan],
  );
  if (!rows.length) return;
  const pozivi = Number(rows[0].pozivi);
  const vecPoslano: string[] = rows[0].upozorenja || [];

  const sada = new Date();
  const proteklo = sada.getUTCDate();
  const daniUMjesecu = new Date(Date.UTC(sada.getUTCFullYear(), sada.getUTCMonth() + 1, 0)).getUTCDate();
  const procjena = Math.round((pozivi / Math.max(proteklo, 1)) * daniUMjesecu);
  const { rows: v } = await pool.query(`SELECT pg_database_size(current_database()) AS b`);
  const prostorMb = Math.round(Number(v[0].b) / 1024 / 1024);

  const razlozi: { kljuc: string; tekst: string }[] = [];
  if (pozivi >= PRAG_POZIVA)
    razlozi.push({ kljuc: "pozivi", tekst: `Ovaj mjesec potrošeno je oko <b>${pozivi.toLocaleString("hr-HR")}</b> od ${GRANICA_POZIVA.toLocaleString("hr-HR")} besplatnih poziva poslužitelju (Vercel).` });
  else if (proteklo >= 7 && procjena >= GRANICA_POZIVA)
    razlozi.push({ kljuc: "tempo", tekst: `Ovim tempom do kraja mjeseca potrošit će se oko <b>${procjena.toLocaleString("hr-HR")}</b> poziva poslužitelju, a besplatno ih je ${GRANICA_POZIVA.toLocaleString("hr-HR")} (Vercel).` });
  if (prostorMb >= PRAG_PROSTORA_MB)
    razlozi.push({ kljuc: "prostor", tekst: `Baza zauzima <b>${prostorMb} MB</b> od ${GRANICA_PROSTORA_MB} MB besplatnog prostora (Neon). Najviše prostora troše fotografije iz Buvljaka i datoteke iz Bilješki.` });

  const nova = razlozi.filter((r) => !vecPoslano.includes(r.kljuc));
  if (!nova.length) return;

  const { rows: s } = await pool.query(
    `SELECT (SELECT count(*) FROM schools) AS skole, (SELECT count(*) FROM users WHERE aktivan) AS korisnici`,
  );
  const prima = process.env.UPOZORENJE_EMAIL || process.env.SMTP_FROM || process.env.SMTP_USER;
  if (!prima) return;
  const html = `
    <div style="font-family:'Segoe UI',sans-serif;max-width:520px;margin:0 auto;background:#f7f3ee;padding:28px;border-radius:16px">
      <h1 style="margin:0 0 16px;color:#1a1a2e;font-size:24px">Peer<span style="color:#1a8a72">Up</span> · potrošnja</h1>
      <div style="background:#fff;border-radius:12px;padding:22px;border:1.5px solid #e5e0da;color:#333;line-height:1.6">
        <p style="margin:0 0 12px">Aplikacija se približava granici besplatnog plana:</p>
        <ul style="margin:0 0 14px;padding-left:20px">${nova.map((r) => `<li style="margin-bottom:8px">${r.tekst}</li>`).join("")}</ul>
        <p style="margin:0 0 6px;font-size:13px;color:#666">Trenutačno: ${s[0].skole} škola, ${s[0].korisnici} aktivnih korisnika, baza ${prostorMb} MB, ovaj mjesec oko ${pozivi.toLocaleString("hr-HR")} poziva.</p>
        <p style="margin:0;font-size:13px;color:#666">Detalje možeš pogledati na vercel.com (projekt → Usage) i na neon.com (nadzorna ploča projekta).</p>
      </div>
      <p style="text-align:center;color:#aaa;font-size:11px;margin-top:14px">Ova poruka stiže samo vlasniku aplikacije, najviše jednom mjesečno za svaki razlog.</p>
    </div>`;
  const ok = await posaljiEmail(prima, "PeerUp — približava se granica besplatnog plana", html);
  if (ok) {
    await pool.query(
      `UPDATE potrosnja SET upozorenja = array_cat(upozorenja, $2::text[]) WHERE mjesec = $1`,
      [mjesec(), nova.map((r) => r.kljuc)],
    );
  } else {
    provjerenoDana = "";
    await pool.query(`UPDATE potrosnja SET zadnja_provjera = NULL WHERE mjesec = $1`, [mjesec()]);
  }
}

// Na poslužitelju bez stalnog rada posao se mora završiti prije odgovora, inače se može prekinuti.
// Brojač se sprema tek svakih 20 poziva, pa je to rijetko i kratko.
export function pratiPotrosnju(_req: Request, _res: Response, next: NextFunction) {
  brojac += 1;
  if (brojac >= 20 || Date.now() - zadnjeSpremanje > 60_000 || provjerenoDana !== danas()) {
    spremiBrojac()
      .then(dnevnaProvjera)
      .catch((err) => logger.error(err, "Greška pri praćenju potrošnje"))
      .finally(() => next());
    return;
  }
  next();
}
