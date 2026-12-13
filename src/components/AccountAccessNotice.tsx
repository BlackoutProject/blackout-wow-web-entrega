"use client";

import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import { DISCORD_INVITE_URL } from "@/lib/site-config";
import type { AccountProblem } from "@/lib/account-access";
import { useInterfaceCopy } from "@/lib/use-interface-copy";

export function AccountAccessNotice({ problem, onRetry }: { problem: AccountProblem; onRetry: () => void }) {
  const { t } = useTranslation(), ui = useInterfaceCopy();
  const { logout } = useAuth();
  const message = problem === "unlinked" ? t("auth.login.unlinked") :
    problem === "session" ? t("auth.login.session") :
    ui("No se ha podido conectar con el servidor. Inténtalo de nuevo en unos minutos.");
  return <section className="mx-auto my-10 max-w-xl rounded-2xl border border-amber-300/20 bg-zinc-950/85 px-6 py-7 text-center">
    <p role="alert" className="text-sm leading-6 text-zinc-200">{message}</p>
    <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-sm">
      <button className="wc-button" type="button" onClick={onRetry}>{ui("Reintentar")}</button>
      {problem === "unlinked" && DISCORD_INVITE_URL && <a className="text-amber-200 underline underline-offset-4" href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">{t("auth.login.help")}</a>}
      <button type="button" className="min-h-11 text-sky-200 underline underline-offset-4" onClick={logout}>{t("auth.login.again")}</button>
    </div>
  </section>;
}
