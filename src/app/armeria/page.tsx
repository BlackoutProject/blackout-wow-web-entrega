import { PublicSchema } from "@/components/PublicSchema";
import { Suspense } from "react";
import { ArmoryDirectory, ArmoryLoading } from "@/components/armory/Armory";
import { localizedPageMetadata } from "@/lib/page-metadata";
export function generateMetadata() { return localizedPageMetadata({ title: "Armería", description: "Busca personajes de Blackout-WoW y consulta su equipo, nivel, hermandad y estadísticas guardadas por el servidor.", pathname: "/armeria" }); }
export default function Page() { return <><PublicSchema path="/armeria"/><Suspense fallback={<ArmoryLoading/>}><ArmoryDirectory/></Suspense></>; }
