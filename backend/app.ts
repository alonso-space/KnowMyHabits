import { settings } from "./src/env.ts";
import express from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import pool from "./src/database/pool.ts";
import { errorHandler } from "./src/middlewares/errorHandler.ts";
import authRouter from "./src/routes/authRouter.ts";
import accountRouter from "./src/routes/accountRouter.ts";
import adminRouter from "./src/routes/adminRouter.ts";
import workoutsRouter from "./src/routes/workoutsRouter.ts";
import sleepLogsRouter from "./src/routes/sleepLogsRouter.ts";
import streaksRouter from "./src/routes/streaksRouter.ts";
import foodsRouter from "./src/routes/foodsRouter.ts";
import mealsRouter from "./src/routes/mealsRouter.ts";
import bodyRouter from "./src/routes/bodyRouter.ts";
import presetsRouter from "./src/routes/presetsRouter.ts";
import walletsRouter from "./src/routes/walletsRouter.ts";
import { SESSION_COOKIE, cookieOptions } from "./src/utils/session.ts";
import { initializeDatabase } from "./bootstrap.ts";

const WEEK = 7 * 24 * 60 * 60 * 1000;

const app = express();
const PgSession = connectPgSimple(session);

// Caddy es la única entrada pública y reenvía el protocolo original.
app.set("trust proxy", 1);

app.disable("x-powered-by");
// La importación trae fotos y pesa más: su ruta lee el cuerpo por su cuenta, después de comprobar la sesión
const smallJson = express.json({ limit: "10kb" });
app.use((req, res, next) => (req.path === "/account/import" ? next() : smallJson(req, res, next)));
app.use(
  session({
    name: SESSION_COOKIE,
    secret: settings.sessionSecret,
    store: new PgSession({ pool, tableName: "session", createTableIfMissing: true }),
    resave: false,
    saveUninitialized: false,
    cookie: { ...cookieOptions, maxAge: WEEK },
  }),
);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/auth", authRouter);
app.use("/account", accountRouter);
app.use("/admin", adminRouter);
app.use("/workouts", workoutsRouter);
app.use("/sleep", sleepLogsRouter);
app.use("/streaks", streaksRouter);
app.use("/foods", foodsRouter);
app.use("/meals", mealsRouter);
app.use("/body", bodyRouter);
app.use("/presets", presetsRouter);
app.use("/wallets", walletsRouter);
app.use(errorHandler);

async function startServer(): Promise<void> {
  try {
    await initializeDatabase();
    app.listen(settings.appPort, () => {
      console.log(`KnowMyHabits API listening on https://localhost:${settings.appPort}`);
    });
  } catch (error) {
    console.error("No se pudo iniciar KnowMyHabits:", error instanceof Error ? error.message : error);
    await pool.end();
    process.exitCode = 1;
  }
}

await startServer();
