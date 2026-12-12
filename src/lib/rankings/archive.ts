import { monthBounds } from "./protocol";

type Activity = "creatures" | "playtime" | "pvp";
type Snapshot = Record<Activity, number[][]> & {
  month: string;
  recordedAt: string;
  characters: number;
  born: Record<string, number>;
  names: Record<string, string>;
};

// Lifetime totals are monthly scores only for characters born during the
// selected month. Reject the entire affected list if any proof is missing.
export function validNewCharacterScores(data: Snapshot, metric: Activity, month: string, now: Date) {
  if (data.month !== month || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(data.recordedAt)) return false;
  const { start, end } = monthBounds(month);
  const at = Date.parse(data.recordedAt);
  if (!(at >= start.getTime() && at < end.getTime() && at <= now.getTime()) ||
      new Date(at).toISOString() !== data.recordedAt.replace("Z", ".000Z")) return false;
  const scores = data[metric];
  if (!Number.isSafeInteger(data.characters) || !scores.length || scores.length > Math.min(10, data.characters)) return false;
  const seen = new Set<number>();
  for (const [i, pair] of scores.entries()) {
    if (pair.length !== 2) return false;
    const [guid, value] = pair;
    const born = data.born[guid];
    if (!Number.isSafeInteger(guid) || guid <= 0 || seen.has(guid) || !data.names[guid]?.trim() ||
        !Number.isSafeInteger(value) || value <= 0 || !Number.isSafeInteger(born) ||
        born < start.getTime() / 1000 || born > at / 1000) return false;
    if (metric === "playtime" && value > at / 1000 - born) return false;
    const previous = scores[i - 1];
    if (previous && (value > previous[1] || (value === previous[1] && guid < previous[0]))) return false;
    seen.add(guid);
  }
  return true;
}
