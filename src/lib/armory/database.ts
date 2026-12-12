import "server-only";
import mysql, { type Pool } from "mysql2/promise";
import { ArmoryError } from "./protocol";

let pool: Pool | undefined;
export function armoryDatabase() {
  if (process.env.ARMORY_ENABLED !== "true") throw new ArmoryError("unavailable", 503);
  if (pool) return pool;
  const { ARMORY_DB_HOST: host, ARMORY_DB_USER: user, ARMORY_DB_PASSWORD: password, ARMORY_DB_CA: ca } = process.env;
  const port = Number(process.env.ARMORY_DB_PORT || "3306");
  if (!host || !user || !password || !Number.isInteger(port) || port < 1 || port > 65535) throw new ArmoryError("unavailable", 503);
  pool = mysql.createPool({ host, port, user, password, database: "blackout_armory", charset: "utf8mb4",
    connectionLimit: 2, waitForConnections: true, queueLimit: 12, connectTimeout: 5000,
    multipleStatements: false, supportBigNumbers: true, bigNumberStrings: true, timezone: "Z",
    ssl: { rejectUnauthorized: true, verifyIdentity: true, ...(ca ? { ca: ca.replace(/\\n/g, "\n") } : {}) } });
  return pool;
}
