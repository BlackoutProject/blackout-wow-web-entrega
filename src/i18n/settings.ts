export const supportedLngs = ["es", "en", "pt", "ru", "it", "de"] as const;

export type AppLanguage = (typeof supportedLngs)[number];
export const languageNames: Record<AppLanguage, string> = {
  es: "Español", en: "English", pt: "Português (Brasil)", ru: "Русский", it: "Italiano", de: "Deutsch",
};
export const languageTag = (language: string) => language === "pt" ? "pt-BR" : language;
export const locales: Record<AppLanguage,string> = {
  es: "es-ES", en: "en-US", pt: "pt-BR", ru: "ru-RU", it: "it-IT", de: "de-DE",
};

export const defaultLng: AppLanguage = "es";
export const languageCookieName = "lang";

export function isSupportedLanguage(value: string | null | undefined): value is AppLanguage {
  return Boolean(value && supportedLngs.includes(value as AppLanguage));
}

/** Idioma desde cookie `lang` o valor por defecto (servidor y cliente). */
export function resolveAppLanguage(value: string | null | undefined): AppLanguage {
  const code = value?.toLowerCase().split("-")[0];
  return isSupportedLanguage(code) ? code : defaultLng;
}
