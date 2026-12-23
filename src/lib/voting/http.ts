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

async function limitedBody(request: Request, type: string, limit = 8192) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== type) throw new VoteError("invalid_request", 415);
  if (!request.body) throw new VoteError("invalid_request");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) { await reader.cancel(); throw new VoteError("invalid_request", 413); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks).toString("utf8");
}

export async function limitedForm(request: Request) {
  return new URLSearchParams(await limitedBody(request, "application/x-www-form-urlencoded"));
}

export async function limitedJson(request: Request, limit = 8192) {
  const content = await limitedBody(request, "application/json", limit);
  try { return JSON.parse(content) as unknown; }
  catch { throw new VoteError("invalid_request"); }
}
