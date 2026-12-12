export type RealmStatusPayload = {
  playersOnline: number | null;
  realmStatus: string;
  checkedAt?: string;
};

/**
 * Estado público del reino desde blackout-wow-api (`GET /api/v1/public/realm`).
 */
export async function fetchRealmStatus(
  apiBase: string,
): Promise<RealmStatusPayload | null> {
  const base = apiBase.replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/api/v1/public/realm`, {
      next: { revalidate: 15 },
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !["ONLINE", "OFFLINE"].includes(data.realmStatus) ||
      (data.playersOnline !== null && (!Number.isSafeInteger(data.playersOnline) || data.playersOnline < 0))) return null;
    return {realmStatus: data.realmStatus, playersOnline: data.playersOnline,
      ...(typeof data.checkedAt === "string" && Number.isFinite(Date.parse(data.checkedAt)) ? {checkedAt: data.checkedAt} : {})};
  } catch {
    return null;
  }
}
