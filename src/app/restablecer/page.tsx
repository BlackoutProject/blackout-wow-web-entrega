"use client";
import {useInterfaceCopy} from "@/lib/use-interface-copy";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiJson, ApiError } from "@/lib/api";
import { accessLink, accessReference, hasLegacySpace, loginDestination, loginFields, loginProblem, recoveryProblem } from "@/lib/account-access";
import { useAuth } from "@/context/AuthContext";
import { DISCORD_INVITE_URL } from "@/lib/site-config";
import { accountSignal } from "@/lib/session-renewal";
import { takeRecoveryEmail } from "@/lib/recovery-email";
import { SiteShell } from "@/components/SiteShell";

function ResetPageContent() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const { login, isAuthReady, accessToken } = useAuth();
  const emailInput = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [enter, setEnter] = useState(false);
  const [trailingSpace, setTrailingSpace] = useState(false);
  const [saved, setSaved] = useState(false);
  const [reference, setReference] = useState("");

  useEffect(() => {
    const prefilledEmail = takeRecoveryEmail() || searchParams.get("email");
    if (prefilledEmail && emailInput.current && !emailInput.current.value) {
      emailInput.current.value = prefilledEmail;
    }
  }, [searchParams]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting.current) return;
    const form = e.currentTarget;
    const fields = new FormData(form);
    const email = String(fields.get("email") ?? "").trim();
    const code = String(fields.get("code") ?? "").trim();
    const newPassword = String(fields.get("password") ?? "");
    const signIn = enter && isAuthReady && !accessToken;
    const credentials = signIn ? loginFields(fields) : null;
    setReference("");
    if (signIn && !credentials) return setError("auth.login.required");
    if (newPassword !== fields.get("confirm")) return setError("auth.register.passwordMismatch");
    if (!code || !email) return setError("auth.reset.invalid");
    submitting.current = true;
    setError(null);
    setLoading(true);
    try {
      await apiJson<{ message: string }>("/api/v1/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, code, newPassword }),
        signal: accountSignal(15000), cache: "no-store",
      });
    } catch (err) {
      submitting.current = false;
      const status = err instanceof ApiError ? err.status : -1;
      setError(recoveryProblem(status, "RESET"));
      setReference(accessReference("RESET", status));
      setLoading(false);
      return;
    }

    // The code has been consumed. Never resubmit the reset if login fails.
    form.reset();
    setSaved(true);
    if (!credentials) {
      setLoading(false);
      return;
    }
    try {
      await login(credentials.username, credentials.password);
      router.replace(loginDestination(next));
    } catch (err) {
      const problem = err instanceof ApiError ? loginProblem(err) : "failed";
      setError(problem === "credentials" || problem === "failed" ? "auth.reset.loginFailed" : `auth.login.${problem}`);
      setReference(accessReference("LOGIN", err instanceof ApiError ? err.status : -1));
      setLoading(false);
    }
  }

  const warning = error && <div role="alert" className="space-y-2 text-sm leading-relaxed text-red-200">
    <p>{t(error)}</p>
    {reference && <p className="select-all text-xs tabular-nums text-zinc-200" dir="ltr">{reference}</p>}
    {reference && DISCORD_INVITE_URL && <a className="inline-block text-amber-200 underline" href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">{t("auth.login.help")}</a>}
  </div>;
  if (saved) return <SiteShell>
    <div className="mx-auto max-w-md space-y-5 px-4 py-16">
      <h1 className="font-display text-3xl font-semibold text-zinc-50" role="status">{t("auth.reset.saved")}</h1>
      {warning}
      {loading ? <p role="status">{t("auth.login.loading")}</p> :
        <Link className="inline-block text-amber-200 underline underline-offset-4" href={accessLink("/login", next)}>{t("auth.login.title")}</Link>}
    </div>
  </SiteShell>;

  return (
    <SiteShell>
      <div className="mx-auto max-w-md px-4 py-16">
        <h1 className="font-display text-3xl font-semibold text-zinc-50">{t("auth.reset.title")}</h1>
        <p className="mt-2 text-sm text-zinc-300">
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
              name="password" readOnly={loading}
              minLength={8}
              required
            />
          </div>
          <div>
            <label htmlFor="reset-confirm" className="block text-sm text-zinc-300">{t("auth.register.confirmPassword")}</label>
            <input id="reset-confirm" type="password" autoComplete="new-password" name="confirm" required minLength={8}
              className="mt-1 w-full rounded border border-white/15 bg-black/50 px-3 py-2 text-zinc-100 outline-none focus:border-amber-500/60" readOnly={loading}/>
            <p className="mt-2 text-xs text-zinc-300">{t("account.errPwdShort")}</p>
          </div>
          {isAuthReady && !accessToken && <>
            <label className="flex min-h-11 items-center gap-3 text-sm text-zinc-200">
              <input type="checkbox" id="reset-enter" checked={enter} disabled={loading} onChange={event => setEnter(event.currentTarget.checked)} />
              {t("auth.reset.enter")}
            </label>
            {enter && <div>
              <label htmlFor="reset-username" className="block text-sm text-zinc-300">{t("auth.login.username")}</label>
              <input id="reset-username" name="username" autoComplete="username" autoCorrect="off" autoCapitalize="none" spellCheck={false}
                onInput={event=>setTrailingSpace(hasLegacySpace(event.currentTarget.value))} required readOnly={loading}
                className="mt-1 w-full rounded border border-white/15 bg-black/50 px-3 py-2 text-zinc-100 outline-none focus:border-amber-500/60"/>
              {trailingSpace && <label className="mt-2 flex gap-2 text-sm text-zinc-300">
                <input type="checkbox" name="keepSpace" disabled={loading}/>{t("auth.login.keepSpace")}
              </label>}
            </div>}
          </>}
          {warning}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded bg-linear-to-r from-amber-600 to-orange-500 py-2.5 font-semibold text-black disabled:opacity-60"
          >
            {loading ? t("auth.reset.saving") : t(enter && !accessToken ? "auth.reset.saveAndEnter" : "auth.reset.submit")}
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
