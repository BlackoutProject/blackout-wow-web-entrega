"use client";

import { useTranslation } from "react-i18next";
import { SiteShell } from "@/components/SiteShell";
import { RecoveryPanel } from "@/components/RecoveryPanel";
import { resolveAppLanguage } from "@/i18n/settings";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  const { i18n } = useTranslation();
  return <SiteShell><RecoveryPanel language={resolveAppLanguage(i18n.language)} retry={retry} /></SiteShell>;
}
