import { localizedPageMetadata } from "@/lib/page-metadata";

export function generateMetadata() {
  return localizedPageMetadata({
    title: "Votación · Vote Tokens",
    description: "Apoya a Blackout-WoW en sus páginas de votación y consulta los Vote Tokens de tu cuenta web.",
    pathname: "/votar",
    noIndex: true,
  });
}

export default function VotingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
