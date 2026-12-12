import "server-only";
import mysql, { type Pool } from "mysql2/promise";
import { VoteError } from "./protocol";

let pool: Pool | undefined;
export function voteDatabase(mode: "verified" | "click" = "verified") {
  if ((mode === "click" ? process.env.VOTE_CLICKS_ENABLED : process.env.VOTING_ENABLED) !== "true") throw new VoteError("not_ready", 503);
  if (pool) return pool;
  const { VOTE_DB_HOST: host, VOTE_DB_USER: user, VOTE_DB_PASSWORD: password, VOTE_DB_CA: ca } = process.env;
  if (!host || !user || !password) throw new VoteError("not_ready", 503);
  const port = Number(process.env.VOTE_DB_PORT || "3306");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new VoteError("not_ready", 503);
  pool = mysql.createPool({ host, port, user, password, database: "acore_auth", connectionLimit: 3,
    waitForConnections: true, queueLimit: 20, connectTimeout: 5000,
    supportBigNumbers: true, bigNumberStrings: true, timezone: "Z", multipleStatements: false,
    ssl: { rejectUnauthorized: true, verifyIdentity: true, ...(ca ? { ca: ca.replace(/\\n/g, "\n") } : {}) } });
  return pool;
}
