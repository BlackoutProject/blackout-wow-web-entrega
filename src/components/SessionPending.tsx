"use client";

import { useTranslation } from "react-i18next";

/** The recovery link must work even when the JavaScript bundle fails to load. */
export function SessionPending({ path, redirecting = false }: {
  path: "/votar" | "/cuenta/showroom" | "/cuenta";
  redirecting?: boolean;
}) {
  const { t } = useTranslation();
  return <div className="mx-auto max-w-xl px-5 py-10 text-center" role="status">
    <p className="my-4 text-zinc-200">{t(redirecting ? "account.redirecting" : "account.loadingSession")}</p>
    <div className="session-startup-help text-sm leading-6 text-zinc-200">
      {!redirecting && <p>{t("account.slowSession")}</p>}
      <a className="wc-button mt-4 inline-flex min-h-11 items-center justify-center px-5"
        href={redirecting ? "/login?next=" + encodeURIComponent(path) : path}>
        {t(redirecting ? "auth.login.submit" : "account.reloadSession")}
      </a>
    </div>
  </div>;
}
