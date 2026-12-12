import { cookies } from "next/headers";
import { SiteShell } from "@/components/SiteShell";
import { RecoveryPanel } from "@/components/RecoveryPanel";
import { languageCookieName, resolveAppLanguage } from "@/i18n/settings";
import { recoveryCopy } from "@/lib/recovery-copy";

async function getLanguage() {
  return resolveAppLanguage((await cookies()).get(languageCookieName)?.value);
}

export async function generateMetadata() {
  const language = await getLanguage();
  return { title: `404 · ${recoveryCopy[language].notFound}`, robots: { index: false, follow: false } };
}

export default async function NotFound() {
  return <SiteShell><RecoveryPanel language={await getLanguage()} /></SiteShell>;
}
