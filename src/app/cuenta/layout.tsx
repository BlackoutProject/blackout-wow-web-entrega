import { localizedPageMetadata } from "@/lib/page-metadata";

export function generateMetadata() { return localizedPageMetadata({
  title: "Mi cuenta",
  description:
    "Consulta el estado de tu cuenta de Blackout-WoW, revisa tus personajes y accede a las votaciones y al showroom. Necesitas iniciar sesión.",
  pathname: "/cuenta",
  noIndex: true,
}); }

export default function AccountLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
