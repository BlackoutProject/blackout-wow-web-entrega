"use client";
import {useInterfaceCopy} from "@/lib/use-interface-copy";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiJson } from "@/lib/api";
import { accessLink } from "@/lib/account-access";
import { accountSignal } from "@/lib/session-renewal";
import { takeRecoveryEmail } from "@/lib/recovery-email";
import { SiteShell } from "@/components/SiteShell";

function ResetPageContent() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const emailInput = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const prefilledEmail = takeRecoveryEmail() || searchParams.get("email");
    if (prefilledEmail && emailInput.current && !emailInput.current.value) {
      emailInput.current.value = prefilledEmail;
    }
  }, [searchParams]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting.current) return;
    const fields = new FormData(e.currentTarget);
    const email = String(fields.get("email") ?? "").trim();
    const code = String(fields.get("code") ?? "").trim();
    const newPassword = String(fields.get("newPassword") ?? "");
    submitting.current = true;
    setError(null);
    setLoading(true);
    try {
      await apiJson<{ message: string }>("/api/v1/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, code, newPassword }),
        signal: accountSignal(15000), cache: "no-store",
      });
      router.replace(accessLink("/login", next));
    } catch (err) {
      submitting.current = false;
      setError(err instanceof Error ? err.message : "Error");
      setLoading(false);
    }
  }

  return (
    <SiteShell>
      <div className="mx-auto max-w-md px-4 py-16">
        <h1 className="font-display text-3xl font-semibold text-zinc-50">{t("auth.reset.title")}</h1>
        <p className="mt-2 text-sm text-zinc-500">
          {t("auth.reset.subtitle")}
        </p>
        <form method="post" onSubmit={onSubmit} className="mt-8 space-y-4" aria-busy={loading}>
          <div>
            <label htmlFor="reset-email" className="block text-sm text-zinc-400">{t("auth.reset.email")}</label>
            <input id="reset-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
              className="mt-1 w-full rounded border border-white/15 bg-black/50 px-3 py-2 text-zinc-100 outline-none focus:border-amber-500/60"
              name="email" ref={emailInput} readOnly={loading}
              required
            />
          </div>
          <div>
            <label htmlFor="reset-code" className="block text-sm text-zinc-400">{t("auth.reset.otp")}</label>
            <input id="reset-code" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} className="mt-1 w-full rounded border border-white/15 bg-black/50 px-3 py-2 text-zinc-100 outline-none focus:border-amber-500/60"
              name="code" readOnly={loading}
              required
            />
          </div>
          <div>
            <label htmlFor="reset-password" className="block text-sm text-zinc-400">{t("auth.reset.password")}</label>
            <input id="reset-password" type="password" autoComplete="new-password"
              className="mt-1 w-full rounded border border-white/15 bg-black/50 px-3 py-2 text-zinc-100 outline-none focus:border-amber-500/60"
              name="newPassword" readOnly={loading}
              minLength={8}
              required
            />
          </div>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded bg-linear-to-r from-amber-600 to-orange-500 py-2.5 font-semibold text-black disabled:opacity-60"
          >
            {loading ? t("auth.reset.saving") : t("auth.reset.submit")}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-zinc-500">
          <Link href={accessLink("/recuperar", next)} className="text-sky-300 hover:underline">
            {t("auth.reset.back")}
          </Link>
        </p>
      </div>
    </SiteShell>
  );
}

export default function ResetPage(){
 const ui=useInterfaceCopy();return <Suspense fallback={<SiteShell><div className="portal-loading">{ui("Cargando…")}</div></SiteShell>}><ResetPageContent/></Suspense>;}
