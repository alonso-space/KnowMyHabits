import { settings } from "./src/env.ts";
import { readFileSync } from "node:fs";
import pool from "./src/database/pool.ts";
import { hashPassword } from "./src/utils/passwords.ts";
import { isValidPassword, parseUsername } from "./src/utils/validators.ts";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const schemaFile = new URL("./src/database/schema.sql", import.meta.url);


export async function initializeDatabase(): Promise<void> {
  await pool.query(readFileSync(schemaFile, "utf8"));
  console.log("✓ Estructura de la base de datos lista.");

  const username = parseUsername(settings.ownerUser);
  const ownerPassword = settings.ownerPassword;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(74618291)");
    const { rows } = await client.query<{ count: string }>("SELECT COUNT(*) FROM users");
    if (Number(rows[0].count) === 0) {
      if (username === null || !isValidPassword(ownerPassword)) {
        throw new Error("La base no tiene usuarios. Define OWNER_USER y OWNER_PASSWORD (mínimo 8 caracteres).");
      }
      const passwordHash = await hashPassword(ownerPassword);
      await client.query(
        `INSERT INTO users (username, password_hash, role_id)
         VALUES ($1, $2, (SELECT id_role FROM roles WHERE role_name = 'owner'))`,
        [username, passwordHash],
      );
      console.log(`✓ Propietario "${username}" creado.`);
    } else {
      console.log("✓ Ya existen usuarios: no se crea propietario.");
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}


if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  try {
    await initializeDatabase();
  } catch (error) {
    console.error("Error en bootstrap:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
