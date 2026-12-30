import { VoteError } from "./protocol";
import { AccountSessionError } from "../account-session";

export function voteJson(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer" } });
}

export function voteFailure(error: unknown) {
  if (error instanceof VoteError || error instanceof AccountSessionError) return voteJson({ code: error.code }, error.status);
  // Do not expose SQL, account details, callback URLs or credentials in browser errors/logs.
  return voteJson({ code: "temporarily_unavailable" }, 503);
}

export async function limitedBody(request: Request, maxBytes = 8192) {
  if (!request.body) throw new VoteError("invalid_request");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); throw new VoteError("invalid_request", 413); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}

export async function limitedJson(request: Request, maxBytes = 8192) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw new VoteError("invalid_request", 415);
  try { return JSON.parse((await limitedBody(request,maxBytes)).toString("utf8")) as unknown; }
  catch (error) {
    if (error instanceof VoteError) throw error;
    throw new VoteError("invalid_request");
  }
}
