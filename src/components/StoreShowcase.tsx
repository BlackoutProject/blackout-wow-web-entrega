"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { DonorCatalogData } from "@/lib/donor/catalog";
import { useAuth } from "@/context/AuthContext";
import { accountSignal } from "@/lib/session-renewal";
const DonorShowroom = dynamic(() => import("@/components/donor/DonorShowroom").then(module => module.DonorShowroom));
export function StoreShowcase() {
  const { accessToken } = useAuth();
  return accessToken ? <AccountShowroom key={accessToken} accessToken={accessToken}/> : null;
}

function AccountShowroom({accessToken}: {accessToken: string}) {
  const { refreshSession } = useAuth();
  const [catalog, setCatalog] = useState<DonorCatalogData | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    setFailed(false);
    void fetch("/api/donor/catalog", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", signal: accountSignal(20000, controller.signal) }).then(async response => {
      if (response.status === 401 || response.status === 403) {
        if (!controller.signal.aborted && await refreshSession(accessToken) === "unavailable") setFailed(true);
        return;
      }
      if (!response.ok) throw new Error("catalog_unavailable");
      const result = await response.json();
      if (!Array.isArray(result?.items) || !result.items.length) throw new Error("empty_catalog");
      if (!controller.signal.aborted) setCatalog(result);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [accessToken, retry, refreshSession]);
  return <DonorShowroom catalog={catalog} accessToken={accessToken}
    catalogFailed={failed} retryCatalog={() => setRetry(value => value + 1)}/>;
}
