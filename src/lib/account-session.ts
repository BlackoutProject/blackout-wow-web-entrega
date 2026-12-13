import "server-only";
import { gameAccountProblem, gameIdentity } from "./account-access";

export class AccountSessionError extends Error {
  constructor(public readonly code: string, public readonly status: number) { super(code); }
}

export function accountAuthorization(request: Request) {
  const authorization = request.headers.get("authorization") || "";
  if (authorization.length > 8192 || !/^Bearer [A-Za-z0-9._~-]+$/.test(authorization)) {
    throw new AccountSessionError("session_expired", 401);
  }
  return authorization;
}

/** Verify tokens with the existing account service; never trust a decoded browser JWT. */
export async function requireAccountSession(request: Request) {
  const authorization = accountAuthorization(request);
  let response: Response;
  try {
    response = await fetch("https://api.blackout-wow.com/api/v1/me/game-account", {
      headers: { Authorization: authorization, Accept: "application/json" }, cache: "no-store",
      redirect: "error", signal: AbortSignal.timeout(6000),
    });
  } catch { throw new AccountSessionError("temporarily_unavailable", 503); }
  if (response.status === 401 || response.status === 403) throw new AccountSessionError("session_expired", 401);
  if (gameAccountProblem(response.status) === "unlinked") throw new AccountSessionError("account_unlinked", 409);
  if (!response.ok) throw new AccountSessionError("temporarily_unavailable", 503);
  let account: unknown;
  try { account = await response.json(); }
  catch { throw new AccountSessionError("temporarily_unavailable", 503); }
  const identity = gameIdentity(account);
  if (!identity) throw new AccountSessionError("account_unlinked", 409);
  return identity;
}
