import { localizedPageMetadata } from "@/lib/page-metadata";

export function generateMetadata() {
  return localizedPageMetadata({
    title: "Showroom Donor",
    description: "Explora el equipo Donor, compara sus atributos y prueba combinaciones en tu personaje. Donaciones mediante el Discord de Blackout.",
    pathname: "/cuenta/showroom",
    noIndex: true,
  });
}

export default function ShowroomLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
