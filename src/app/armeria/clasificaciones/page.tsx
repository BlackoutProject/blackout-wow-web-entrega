import { Suspense } from "react";
import { MonthlyLeaderboards } from "@/components/armory/MonthlyLeaderboards";
import { localizedPageMetadata } from "@/lib/page-metadata";
export const dynamic = "force-dynamic";
export function generateMetadata() { return localizedPageMetadata({ title: "Clasificaciones mensuales", description: "Top 10 mensual de Blackout-WoW: PvP, criaturas, World Bosses, votos y horas jugadas.", pathname: "/armeria/clasificaciones" }); }
export default function Page() { return <Suspense fallback={<div style={{ minHeight: "70vh" }}/>}><MonthlyLeaderboards currentMonth={new Date().toISOString().slice(0, 7)}/></Suspense>; }
