import { localizedPageMetadata } from "@/lib/page-metadata";
import { notFound } from "next/navigation";
import { ArmoryCharacterProfile } from "@/components/armory/Armory";
import { parseGuid, parseSource } from "@/lib/armory/protocol";
export function generateMetadata() { return localizedPageMetadata({ title: "Armería", description: "Equipo y estadísticas del personaje.", pathname: "/armeria", noIndex: true }); }
export default async function Page({ params }: { params: Promise<{ source: string; guid: string }> }) {
  const { source, guid } = await params;
  try { parseGuid(guid); parseSource(source); } catch { notFound(); }
  return <ArmoryCharacterProfile source={source as "original" | "new"} guid={guid}/>;
}
