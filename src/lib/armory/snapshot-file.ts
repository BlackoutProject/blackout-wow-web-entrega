import { readFile, stat } from "node:fs/promises";

// One exported file in memory. Concurrent profile/list requests share the read;
// a changed, missing or invalid file never silently falls back to the old data.
let cached: { file: string; signature: string; pending: Promise<unknown> } | undefined;
export async function readSnapshotFile(file: string): Promise<unknown> {
  const info = await stat(file);
  const signature = `${info.size}:${info.mtimeMs}:${info.ctimeMs}`;
  if (cached?.file === file && cached.signature === signature) return cached.pending;
  const pending = readFile(file, "utf8").then(text => JSON.parse(text) as unknown);
  cached = { file, signature, pending };
  try { return await pending; }
  catch (error) {
    if (cached?.pending === pending) cached = undefined;
    throw error;
  }
}
