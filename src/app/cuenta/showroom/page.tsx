"use client";
import { SiteShell } from "@/components/SiteShell";
import { StoreShowcase } from "@/components/StoreShowcase";
import { RequireAccount } from "@/components/RequireAccount";
export default function ShowroomPage() {
  return <SiteShell><RequireAccount returnTo="/cuenta/showroom"><StoreShowcase/></RequireAccount></SiteShell>;
}
