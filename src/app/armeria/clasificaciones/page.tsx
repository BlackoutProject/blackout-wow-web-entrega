import { PublicSchema } from "@/components/PublicSchema";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { rankingPath, utcMonth } from "@/lib/rankings/protocol";
import { MonthlyLeaderboards } from "@/components/armory/MonthlyLeaderboards";
import { localizedPageMetadata } from "@/lib/page-metadata";
export const dynamic = "force-dynamic";
export function generateMetadata() { return localizedPageMetadata({ title: "Clasificaciones mensuales", description: "Top 10 mensual de Blackout-WoW de PvP, criaturas, votos y horas jugadas.", pathname: "/armeria/clasificaciones" }); }

export default async function Page({ searchParams }: PageProps<"/armeria/clasificaciones">) {
  const { category, month } = await searchParams;
  const now = new Date();
  // Keep old bookmarks useful, including those pointing at an archived month.
  if (category === "bosses") {
    const current = utcMonth(now);
    const archive = typeof month === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(month) && month < current;
    redirect(rankingPath("creatures", archive ? month : current, current));
  }
  return <><PublicSchema path="/armeria/clasificaciones"/><Suspense fallback={<div style={{ minHeight: "70vh" }}/>}><MonthlyLeaderboards serverTime={now.toISOString()}/></Suspense></>;
}
