import "server-only";
import { X509Certificate } from "node:crypto";
import { createConnection } from "node:net";
import type { PoolOptions } from "mysql2/promise";

// This installation has its own private CA. Its certificate names the MySQL
// service separately from the DNS address used to open the TCP connection.
const blackoutCA = "A7:5E:FA:FB:C6:42:04:00:65:95:53:88:16:56:74:85:95:08:4D:60:84:F8:FD:D8:51:EE:2A:87:8D:15:94:89";
const serviceName = "MySQL_Server_8.4.10_Auto_Generated_Server_Certificate";

export function mysqlTransport(host: string, port: number, pem?: string, profile = process.env.BLACKOUT_MYSQL_TLS_PROFILE): PoolOptions {
  const ca = pem?.replace(/\\n/g, "\n");
  const ssl = { rejectUnauthorized: true, verifyIdentity: true, ...(ca ? { ca } : {}) };
  if (!profile) return { host, port, ssl };
  if (profile !== "blackout-2026" || host !== "api.blackout-wow.com" || port !== 3306 || !ca) {
    throw new Error("invalid_mysql_profile");
  }
  const authority = new X509Certificate(ca);
  if (!authority.ca || authority.fingerprint256 !== blackoutCA) throw new Error("invalid_mysql_ca");
  // Pass only the verified CA, even if the PEM input contains more certificates.
  // mysql2 checks the service name and chain before sending login credentials.
  return {
    host: serviceName, port, ssl: { ...ssl, ca: authority.toString() },
    stream: () => createConnection({ host, port, keepAlive: true, noDelay: true }),
  };
}
