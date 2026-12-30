import { PublicSchema } from "@/components/PublicSchema";
import ConnectContent from '@/components/ConnectContent';
import { localizedPageMetadata } from "@/lib/page-metadata";
export function generateMetadata() { return localizedPageMetadata({
  title: "Descargar WoW 3.3.5a y conectar al servidor",
  description:
    "Crea tu cuenta en Blackout-WoW, descarga el cliente WoW 3.3.5a en español o inglés e instala los parches y complementos para jugar en el servidor.",
  pathname: "/como-conectarme",
  keywords: [
    "realmlist Blackout WoW",
    "conectar WoW 3.3.5a",
    "cliente WotLK private server",
  ],
}); }
export default function Page(){return <><PublicSchema path="/como-conectarme"/><ConnectContent/></>;}
