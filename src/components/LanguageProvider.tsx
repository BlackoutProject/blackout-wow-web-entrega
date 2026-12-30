"use client";

import { useEffect, useMemo } from "react";
import { I18nextProvider } from "react-i18next";
import { EngineerChat } from "./engineer/EngineerChat";
import { ensureI18nInitialized } from "@/i18n/client";
import { publicLanguage } from "@/i18n/public-paths";
import { type AppLanguage, resolveAppLanguage, languageCookieName, languageTag, rememberLanguage } from "@/i18n/settings";

export function LanguageProvider({ children, initialLanguage }: {
  children: React.ReactNode;
  initialLanguage: AppLanguage;
}) {
  const i18n = useMemo(() => ensureI18nInitialized(initialLanguage), [initialLanguage]);
  useEffect(() => {
    const sync = (value: string) => { document.documentElement.lang = languageTag(value); };
    const applyLanguage = () => {
      const url = new URL(window.location.href);
      const explicit = publicLanguage(url.pathname, url.searchParams);
      const stored = document.cookie.split("; ").find(value => value.startsWith(languageCookieName + "="))?.split("=")[1];
      if (explicit && explicit !== stored) rememberLanguage(explicit);
      const language = explicit ?? resolveAppLanguage(stored || initialLanguage);
      void i18n.changeLanguage(language);
      sync(language);
    };
    applyLanguage();
    i18n.on("languageChanged", sync);
    window.addEventListener("popstate", applyLanguage);
    return () => {
      i18n.off("languageChanged", sync);
      window.removeEventListener("popstate", applyLanguage);
    };
  }, [i18n, initialLanguage]);
  return <I18nextProvider i18n={i18n}>{children}<EngineerChat/></I18nextProvider>;
}
