export const metrics = ["web","game","characters","visitors","views"] as const;
export type Metric = typeof metrics[number];
export type Counts = Record<Metric, number>;
export type Activity = {
  checkedAt: string;
  starts: Record<Metric, string | null>;
  days: Record<string, Partial<Counts>>;
  current?: Partial<Omit<Counts,"visitors"|"views">>;
  visitsIncomplete?:boolean;
};

export const dayKey = (date: Date) => date.toISOString().slice(0,10);
export const presets = ["today","yesterday","3","5","7","thisMonth","previous","month","quarter","all"] as const;
export type Preset = typeof presets[number];
export const atUTC = (key: string) => new Date(key + "T00:00:00Z");
export function shiftDay(key: string, n: number) {
  const d = atUTC(key);
  d.setUTCDate(d.getUTCDate()+n);
  return dayKey(d);
}

export function datesFor(preset: Preset, today: string, first: string) {
  if (preset === "thisMonth") return {from:today.slice(0,7)+"-01",to:today};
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
  const totals: Counts = {web:0,game:0,characters:0,visitors:0,views:0};
  for (let day=to;day>=from;day=shiftDay(day,-1)) {
    days.push(day);
    for (const metric of metrics) totals[metric] += data.days[day]?.[metric] ?? 0;
  }
  return {days, totals};
}

// Coverage is independent for each source. A day before measurement began
// is unknown, even when other sources have a record for the same date.
export function dailyValue(data:Activity, day:string, metric:Metric) {
  if (metric === "visitors" && data.visitsIncomplete) return null;
  const first=data.starts[metric];
  return first && day>=first ? data.days[day]?.[metric]??0 : null;
}

// Web visits are page loads, including repeats. The older browser-per-day
// count cannot supply page loads, even on days with no view data.
export const activityColumns = ["views","web","characters"] as const;

// Dates shown in the report only come from the three visible series.
// Game account creation can predate the portal by months.
export function firstReportedDay(data: Activity) {
  return activityColumns.flatMap(key => {
    const start=data.starts[key];
    return start && dailyValue(data,start,key)!==null ? [start] : [];
  }).sort()[0] ?? data.checkedAt.slice(0,10);
}

export function periodReport(data: Activity, from:string, to:string) {
  const first=firstReportedDay(data);
  const {days,totals}=summarize(data,first>from?first:from,to);
  function range(metric:Metric) {
    const start=data.starts[metric];
    if (!start || dailyValue(data,to,metric)===null) return null;
    return {from:start>from?start:from, to, total:totals[metric]};
  }
  return {days, columns:activityColumns.map(range)};
}

// A subtotal since measurement began cannot stand in for the selected period.
// Keep the original bounds on each source for the coverage notice and drilldown.
export function comparableReport(data: Activity, from:string, to:string) {
  const {days, columns} = periodReport(data,from,to);
  const totals = columns.map(entry => entry?.from === from ? entry.total : null);
  const partials = columns.flatMap((entry,index) =>
    entry && entry.from>from ? [{index,...entry}] : []);
  return {days,columns,totals,partials};
}

// Only group the selected days. A month with no coverage stays unknown,
// while a measured month with no registrations is a genuine zero.
export function calendarMonths(data:Activity, days:string[]) {
  const groups = new Map<string,string[]>();
  for (const day of days) {
    const key=day.slice(0,7);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key)!.push(day);
  }
  return Array.from(groups,([key,dates])=>{
    return {key,...comparableReport(data,dates[dates.length-1],dates[0])};
  });
}

export function activityCSV(data:Activity, days:string[], headers:string[], separator=";") {
  const rows=days.map(day=>[day,...activityColumns.map(key=>dailyValue(data,day,key)??"")]);
  return "\ufeff"+[headers,...rows].map(row=>row.join(separator)).join("\r\n")+"\r\n";
}

export function trend(data:Activity,days:string[],metric:Metric) {
  const covered=days.filter(day=>dailyValue(data,day,metric)!==null).reverse();
  const monthly=covered.length>62;
  const bars:{day:string;value:number}[]=[];
  for(const day of covered) {
    const value=dailyValue(data,day,metric)??0;
    const last=bars.at(-1);
    if(monthly && last?.day.slice(0,7)===day.slice(0,7)) last.value+=value;
    else bars.push({day,value});
  }
  return {monthly,bars};
}
