import { localizedPageMetadata } from "@/lib/page-metadata";
import { notFound } from "next/navigation";
import { ArmoryCharacterProfile } from "@/components/armory/Armory";
import { directoryQuery, parseGuid, parseSearch, parseSource } from "@/lib/armory/protocol";
export function generateMetadata() { return localizedPageMetadata({ title: "Armería", description: "Equipo y estadísticas del personaje.", pathname: "/armeria", noIndex: true }); }
export default async function Page({ params, searchParams }: {
  params: Promise<{ source: string; guid: string }>;
  searchParams: Promise<{ search?: string | string[]; page?: string | string[] }>;
}) {
  const { source, guid } = await params;
  try { parseGuid(guid); parseSource(source); } catch { notFound(); }
  const { search, page } = await searchParams;
  let filter = "";
  try {
    const parsed = parseSearch(new URLSearchParams({
      search: typeof search === "string" ? search : "",
      page: typeof page === "string" ? page : "1",
    }));
    filter = directoryQuery(parsed.search, String(parsed.page));
  } catch { /* Invalid directory filters must not hide a valid profile. */ }
  return <ArmoryCharacterProfile source={source as "original" | "new"} guid={guid} filter={filter}/>;
}
