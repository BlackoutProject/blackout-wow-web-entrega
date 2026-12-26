import "server-only";
import mysql, { type Connection } from "mysql2/promise";
import { ArmoryError } from "./protocol";
import { mysqlTransport } from "../mysql-transport";

export type ReadConnection = Pick<Connection, "query" | "execute">;

export async function openArmoryConnection() {
  if (process.env.ARMORY_ENABLED !== "true") throw new ArmoryError("unavailable", 503);
  const { ARMORY_DB_HOST: host, ARMORY_DB_USER: user, ARMORY_DB_PASSWORD: password, ARMORY_DB_CA: ca } = process.env;
  const port = Number(process.env.ARMORY_DB_PORT || "3306");
  if (!host || !user || !password || !Number.isInteger(port) || port < 1 || port > 65535) throw new ArmoryError("unavailable", 503);
  for (let attempt = 0; ; attempt++) {
    try {
      return await mysql.createConnection({ ...mysqlTransport(host, port, ca), user, password, database: "blackout_armory",
        charset: "utf8mb4", connectTimeout: 5000, multipleStatements: false,
        supportBigNumbers: true, bigNumberStrings: true, timezone: "Z" });
    } catch (error) {
      const { errno, code } = error as { errno?: number; code?: string };
      // One retry on a timed-out handshake stays within the 20s browser read budget.
      if (code === "ETIMEDOUT" ? attempt > 0 : attempt >= 3 || (errno !== 1226 && errno !== 1203 && code !== "ECONNRESET")) throw error;
      await new Promise(resolve => setTimeout(resolve, 200 * 2 ** attempt + Math.random() * 200));
    }
  }
}

// Only stateless SELECTs share this connection. A suspended serverless instance
// cannot run idle timers, so release the socket before its final response.
export function shareReads(open: () => Promise<Connection>) {
  let pending: Promise<Connection> | undefined;
  let readers = 0;
  return async function read<T>(work: (db: ReadConnection) => Promise<T>): Promise<T> {
    const current = pending ??= open();
    ++readers;
    try {
      return await work(await current);
    } finally {
      if (--readers === 0) {
        pending = undefined;
        const db = await current.catch(() => null);
        if (db) await db.end().catch(() => db.destroy());
      }
    }
  };
}

export const withArmoryDatabase = shareReads(openArmoryConnection);
