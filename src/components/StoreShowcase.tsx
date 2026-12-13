"use client";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { DonorCatalogData } from "@/lib/donor/catalog";
import { showroomCopy } from "@/lib/donor/showroom-copy";
import { armoryCopy } from "@/lib/armory/copy";
import { resolveAppLanguage } from "@/i18n/settings";
import { useAuth } from "@/context/AuthContext";
const DonorShowroom = dynamic(() => import("@/components/donor/DonorShowroom").then(module => module.DonorShowroom));
export function StoreShowcase() {
  const { i18n } = useTranslation();
  const language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language);
  const { accessToken, refreshSession } = useAuth();
  const [catalog, setCatalog] = useState<DonorCatalogData | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    setFailed(false);
    void fetch("/api/donor/catalog", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", signal: controller.signal }).then(async response => {
      if (response.status === 401 || response.status === 403) {
        if (!controller.signal.aborted && await refreshSession(accessToken) === "unavailable") setFailed(true);
        return;
      }
      if (!response.ok) throw new Error("catalog_unavailable");
      const result = await response.json();
      if (!controller.signal.aborted) setCatalog(result);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [accessToken, retry, refreshSession]);
  if (!accessToken) return null;
  if (catalog) return <DonorShowroom key={accessToken} catalog={catalog} accessToken={accessToken}/>;
  return <section id="donor" className="mx-auto max-w-6xl px-6 py-12" role="status"><p>{failed ? showroomCopy[language].catalogError : armoryCopy[language].loading}</p>{failed && <button className="wc-button mt-4" onClick={() => setRetry(value => value + 1)}>{armoryCopy[language].retry}</button>}</section>;
}
