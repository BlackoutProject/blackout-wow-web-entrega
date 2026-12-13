"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiJson, ApiError } from "@/lib/api";
import { accessLink, accessReference, recoveryProblem } from "@/lib/account-access";
import { DISCORD_INVITE_URL } from "@/lib/site-config";
import { accountSignal } from "@/lib/session-renewal";
import { prepareRecovery } from "@/lib/recovery-email";
import { SiteShell } from "@/components/SiteShell";

function ForgotContent() {
  const { t } = useTranslation();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const reset = accessLink("/restablecer", next);
  const submitting = useRef(false);
  const [error, setError] = useState<{ key: string; reference: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting.current) return;
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    submitting.current = true;
    setError(null);
    setLoading(true);
    try {
      await apiJson("/api/v1/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
        signal: accountSignal(15000), cache: "no-store",
      });
      setRedirecting(true);
      prepareRecovery(email);
      router.push(reset);
    } catch (err) {
      submitting.current = false;
      const status = err instanceof ApiError ? err.status : -1;
      setError({key:recoveryProblem(status, "MAIL"), reference:accessReference("MAIL", status)});
    } finally {
      setLoading(false);
    }
  }

  return (
    <SiteShell>
      <div className="mx-auto max-w-md px-4 py-16">
        <h1 className="font-display text-3xl font-semibold text-zinc-50">{t("auth.forgot.title")}</h1>
        <p className="mt-2 text-sm text-zinc-300">
          {t("auth.forgot.subtitle")}
        </p>
        <form method="post" onSubmit={onSubmit} className="mt-8 space-y-4" aria-busy={loading}>
          <div>
            <label htmlFor="recover-email" className="block text-sm text-zinc-400">{t("auth.forgot.email")}</label>
            <input id="recover-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
              className="mt-1 w-full rounded border border-white/15 bg-black/50 px-3 py-2 text-zinc-100 outline-none focus:border-sky-500/60"
              name="email" readOnly={loading || redirecting}
              required
            />
          </div>
          {redirecting && <p role="status" className="text-sm text-zinc-200">{t("auth.forgot.redirectingHint")}</p>}
          {error && <div role="alert" className="space-y-2 text-sm text-red-200">
            <p>{t(error.key)}</p>
            <p className="select-all text-xs tabular-nums text-zinc-200" dir="ltr">{error.reference}</p>
            {DISCORD_INVITE_URL && <a className="inline-block text-amber-200 underline" href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">{t("auth.login.help")}</a>}
          </div>}
          <button
            type="submit"
            disabled={loading || redirecting}
            className="w-full rounded border border-sky-500/50 bg-sky-950/50 py-2.5 font-semibold text-sky-100 hover:bg-sky-900/60 disabled:opacity-60"
          >
            {loading ? t("auth.forgot.sending") : redirecting ? t("auth.forgot.redirecting") : t("auth.forgot.submit")}
          </button>
        </form>
        <p className="mt-6 text-center text-sm">
          <Link href={reset} className="text-amber-400 hover:underline">
            {t("auth.forgot.hasCode")}
          </Link>
        </p>
        <p className="mt-5 text-center text-sm">
          <Link href={accessLink("/login",next)} className="text-sky-300 hover:underline">{t("auth.login.title")}</Link>
        </p>
      </div>
    </SiteShell>
  );
}

export default function ForgotPage() {
  const { t } = useTranslation();
  return <Suspense fallback={<SiteShell><div className="portal-loading">{t("auth.login.loadingPage")}</div></SiteShell>}><ForgotContent/></Suspense>;
}
