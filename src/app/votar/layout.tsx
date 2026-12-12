import { localizedPageMetadata } from "@/lib/page-metadata";

export function generateMetadata() {
  return localizedPageMetadata({
    title: "Votación · Vote Coins",
    description: "Apoya a Blackout-WoW en sus páginas de votación y consulta los Vote Coins de tu cuenta web.",
    pathname: "/votar",
    noIndex: true,
  });
}

export default function VotingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
