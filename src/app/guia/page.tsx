import { RealmGuide } from "@/components/RealmGuide";
import { localizedPageMetadata } from "@/lib/page-metadata";

export function generateMetadata() {
  return localizedPageMetadata({
    title: "Guía del reino",
    description: "Busca un World Boss, planifica tu siguiente tier y organiza un grupo de arenas de Blackout-WoW en Discord.",
    pathname: "/guia",
  });
}

export default function Page() {
  return <RealmGuide/>;
}
