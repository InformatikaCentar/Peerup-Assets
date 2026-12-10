import { pool } from "@workspace/db";
import { logger } from "./logger";

// Stvara sve potrebne tablice ako ne postoje (sigurno je pokrenuti više puta)
const SQL = `
CREATE TABLE IF NOT EXISTS schools (
  id SERIAL PRIMARY KEY,
  oib text NOT NULL UNIQUE,
  sifra_skole text NOT NULL,
  naziv text NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id),
  uloga text NOT NULL,
  email text UNIQUE,
  password_hash text,
  kod text UNIQUE,
  ime text,
  prezime text,
  razred text,
  first_login boolean NOT NULL DEFAULT true,
  aktivan boolean NOT NULL DEFAULT true,
  bodovi integer NOT NULL DEFAULT 0,
  avatar text NOT NULL DEFAULT '🧑‍🎓',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS user_sessions (
  sid varchar NOT NULL PRIMARY KEY,
  sess json NOT NULL,
  expire timestamp(6) NOT NULL
);
CREATE INDEX IF NOT EXISTS "IDX_user_sessions_expire" ON user_sessions (expire);
CREATE TABLE IF NOT EXISTS sadrzaj (
  id SERIAL PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  vrsta text NOT NULL,
  kljuc text NOT NULL,
  podaci jsonb NOT NULL,
  autor_id integer REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, vrsta, kljuc)
);
CREATE INDEX IF NOT EXISTS "IDX_sadrzaj_skola_vrsta" ON sadrzaj (school_id, vrsta);
ALTER TABLE users ADD COLUMN IF NOT EXISTS prihvatio_uvjete timestamptz;
CREATE TABLE IF NOT EXISTS datoteke (
  id text PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  vrsta text NOT NULL,
  podaci bytea NOT NULL,
  autor_id integer REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sadrzaj_verzija (
  school_id integer PRIMARY KEY REFERENCES schools(id) ON DELETE CASCADE,
  verzija bigint NOT NULL DEFAULT 0
);
UPDATE users SET bodovi = 0 WHERE uloga <> 'ucenik' AND bodovi <> 0;
CREATE TABLE IF NOT EXISTS obavijesti (
  id SERIAL PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tekst text NOT NULL,
  procitana boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE obavijesti ADD COLUMN IF NOT EXISTS vrsta text NOT NULL DEFAULT 'upozorenje';
CREATE TABLE IF NOT EXISTS pozivni_kodovi (
  kod text PRIMARY KEY,
  napomena text,
  iskoristen_skola_id integer REFERENCES schools(id) ON DELETE SET NULL,
  iskoristen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS potrosnja (
  mjesec text PRIMARY KEY,
  pozivi bigint NOT NULL DEFAULT 0,
  zadnja_provjera text,
  upozorenja text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id SERIAL PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
`;

let spremno: Promise<void> | null = null;

export function osigurajBazu(): Promise<void> {
  if (!spremno) {
    spremno = pool
      .query(SQL)
      .then(() => undefined)
      .catch((err) => {
        spremno = null;
        logger.error(err, "Greška pri pripremi tablica u bazi");
      });
  }
  return spremno ?? Promise.resolve();
}
