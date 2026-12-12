import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseDonorCatalog } from "./catalog";

export async function readDonorPreview() {
  if (process.env.NODE_ENV !== "development" || process.env.ARMORY_LOCAL_SNAPSHOT !== "true") return null;
  return parseDonorCatalog(JSON.parse(await readFile(path.join(process.cwd(), ".qa", "donor-export.json"), "utf8")));
}
