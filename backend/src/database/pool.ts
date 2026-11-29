import pg from "pg";
import { settings } from "../env.ts";

// DATE llega como texto "YYYY-MM-DD"; si no, pg crea un Date en hora local y la fecha puede correrse un día
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

const pool = new pg.Pool({
  host: settings.dbHost,
  port: settings.dbPort,
  user: settings.dbUser,
  password: settings.dbPassword,
  database: settings.dbDatabase,
});

pool.on("error", (error) => {
  console.error("Conexión inactiva de la BD perdida:", error.message);
});

export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

export default pool;
