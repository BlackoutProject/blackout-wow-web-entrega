import { PublicSchema } from "@/components/PublicSchema";
import { RealmGuide } from "@/components/RealmGuide";
import { localizedPageMetadata } from "@/lib/page-metadata";

export function generateMetadata() {
  return localizedPageMetadata({
    title: "Comandos",
    description: "Busca y copia los comandos generales, VIP y VIP Plus de Blackout-WoW.",
    pathname: "/guia",
  });
}

export default function Page() {
  return <><PublicSchema path="/guia"/><RealmGuide/></>;
}
