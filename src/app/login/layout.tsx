import { localizedPageMetadata } from "@/lib/page-metadata";

export function generateMetadata() { return localizedPageMetadata({
  title: "Iniciar sesión",
  description:
    "Entra en Blackout-WoW para ver tus personajes, consultar tu saldo de Vote Tokens y gestionar la seguridad de tu cuenta.",
  pathname: "/login",
  noIndex: true,
}); }

export default function LoginLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
