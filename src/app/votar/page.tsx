"use client";
import { SiteShell } from "@/components/SiteShell";
import { VotingDirectory } from "@/components/VotingDirectory";
import { useAuth } from "@/context/AuthContext";
import { RequireAccount } from "@/components/RequireAccount";
export default function VotingPage() {
  const { accessToken } = useAuth();
  return <SiteShell><RequireAccount returnTo="/votar">{accessToken && <VotingDirectory key={accessToken} accessToken={accessToken}/>}</RequireAccount></SiteShell>;
}
