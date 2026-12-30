import { PublicSchema } from "@/components/PublicSchema";
import ServerContent from '@/components/ServerContent';
import { localizedPageMetadata } from "@/lib/page-metadata";
export function generateMetadata() { return localizedPageMetadata({
  title: "Clases, raids y PvP de nivel 255",
  description:
    "Juega con el Evocador, el Cazador de demonios o el Monje en WotLK. Explora 19 raids exclusivas, más de 30 mapas personalizados y los sets T1–T35.",
  pathname: "/servidor",
  keywords: [
    "servidor WoW Latinoamérica",
    "Blackout WoW WotLK",
    "WoW custom 3.3.5",
  ],
}); }
export default function Page(){return <><PublicSchema path="/servidor"/><ServerContent/></>;}
