export const metrics = ["web","game","characters","visitors"] as const;
export type Metric = typeof metrics[number];
export type Counts = Record<Metric, number>;
export type Activity = {
  checkedAt: string;
  starts: Record<Metric, string | null>;
  days: Record<string, Partial<Counts>>;
  current?: Partial<Omit<Counts,"visitors">>;
  visitsIncomplete?:boolean;
};

export const dayKey = (date: Date) => date.toISOString().slice(0,10);
export const presets = ["today","yesterday","3","5","7","month","quarter","previous","all"] as const;
export type Preset = typeof presets[number];
export const atUTC = (key: string) => new Date(key + "T00:00:00Z");
export function shiftDay(key: string, n: number) {
  const d = atUTC(key);
  d.setUTCDate(d.getUTCDate()+n);
  return dayKey(d);
}

export function datesFor(preset: Preset, today: string, first: string) {
  if (preset === "yesterday") return {from:shiftDay(today,-1), to:shiftDay(today,-1)};
  if (preset === "previous") {
    const to = shiftDay(today.slice(0,7) + "-01",-1);
    return {from:to.slice(0,7) + "-01", to};
  }
  if (preset === "all") return {from:first,to:today};
  if (preset === "month" || preset === "quarter") {
    // Rolling calendar months including today. Clamp the anchor at the end of short months.
    const d = atUTC(today);
    const anchor = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - (preset === "quarter" ? 3 : 1), 1));
    const last = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth()+1, 0));
    anchor.setUTCDate(Math.min(last.getUTCDate(),d.getUTCDate()));
    return {from:shiftDay(dayKey(anchor),1),to:today};
  }
  return {from:shiftDay(today, preset === "today" ? 0 : 1 - Number(preset)),to:today};
}

export function summarize(data: Activity, from:string, to:string) {
  const days: string[] = [];
  const totals: Counts = {web:0,game:0,characters:0,visitors:0};
  for (let day=to;day>=from;day=shiftDay(day,-1)) {
    days.push(day);
    for (const metric of metrics) totals[metric] += data.days[day]?.[metric] ?? 0;
  }
  return {days, totals};
}
