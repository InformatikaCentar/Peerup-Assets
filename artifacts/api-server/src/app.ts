import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "@workspace/db";
import router from "./routes";
import { logger } from "./lib/logger";
import { osigurajBazu } from "./lib/osiguraj-bazu";
import { pratiPotrosnju } from "./lib/potrosnja";

const app: Express = express();

const PgSession = connectPg(session);

// Vercel/Railway su ispred aplikacije kao proxy — potrebno za sigurne (secure) kolačiće
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

const ALLOWED_ORIGINS = [
  /^https?:\/\/localhost(:\d+)?$/,
  /^https:\/\/.*\.vercel\.app$/,
  /^https:\/\/.*\.railway\.app$/,
  /^https:\/\/.*\.replit\.app$/,
  /^https:\/\/.*\.replit\.dev$/,
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (process.env.PUBLIC_URL && origin === process.env.PUBLIC_URL) return callback(null, true);
      if (ALLOWED_ORIGINS.some((pattern) => pattern.test(origin))) {
        return callback(null, true);
      }
      logger.warn({ origin }, "CORS blocked");
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  }),
);

// Sve potrebne tablice stvaraju se automatski ako ne postoje
app.use((_req, _res, next) => {
  osigurajBazu().then(() => next(), () => next());
});
app.use(pratiPotrosnju);

app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    store: new PgSession({
      pool,
      tableName: "user_sessions",
      createTableIfMissing: false,
    }),
    secret: process.env.SESSION_SECRET ?? "peerup-tajni-kljuc-dev",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 7 * 24 * 60 * 60 * 1000,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    },
  }),
);

app.use("/api", router);

export default app;
