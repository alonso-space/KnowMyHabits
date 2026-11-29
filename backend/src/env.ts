import { existsSync } from "node:fs";

const envFile = new URL("../../.env", import.meta.url);

if (existsSync(envFile)) process.loadEnvFile(envFile);

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable ${name}`);
  return value;
}

function toPort(name: string): number {
  const port = Number(required(name));
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} inválido`);
  }
  return port;
}

const sessionSecret = required("SESSION_SECRET");

if (sessionSecret.length < 32) {
  throw new Error("SESSION_SECRET debe tener al menos 32 caracteres");
}

export const settings = {
  appPort: toPort("APP_PORT"),
  dbHost: required("DB_HOST"),
  dbPort: toPort("DB_PORT"),
  dbUser: required("DB_USER"),
  dbPassword: required("DB_PASSWORD"),
  dbDatabase: required("DB_DATABASE"),
  sessionSecret,
  cookieSecure: process.env.COOKIE_SECURE === "true",
  guestRegister: process.env.GUEST_REGISTER === "true",
  ownerUser: process.env.OWNER_USER ?? "",
  ownerPassword: process.env.OWNER_PASSWORD ?? "",
};
