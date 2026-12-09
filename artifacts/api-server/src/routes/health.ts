import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { pool } from "@workspace/db";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

// Provjera veze s bazom — ne otkriva nikakve podatke, samo postoje li potrebne tablice
router.get("/healthz/db", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name IN ('schools', 'users', 'user_sessions')`,
    );
    const tablice = rows.map((r) => r.table_name).sort();
    res.json({ baza: "ok", tablice });
  } catch (err) {
    res.status(500).json({ baza: "greska", poruka: err instanceof Error ? err.message.slice(0, 120) : "nepoznato" });
  }
});

export default router;
