import { defaultLng, isSupportedLanguage, type AppLanguage } from "./settings";

// Only these public pages have language-specific URLs. Never propagate
// search terms, player names, campaign parameters or account links.
export const publicPaths = [
  "/",
  "/servidor",
  "/como-conectarme",
  "/registro",
  "/guia",
  "/armeria",
  "/armeria/clasificaciones",
  "/terminos-y-condiciones",
] as const;

export type PublicPath = (typeof publicPaths)[number];

export function isPublicPath(path: string): path is PublicPath {
  return publicPaths.some((route) => route === path);
}

export function publicLanguage(path: string, query: URLSearchParams) {
  const language = query.get("lang");
  return isPublicPath(path) && isSupportedLanguage(language) ? language : null;
}

export function localizedPath(path: PublicPath, language: AppLanguage) {
  return language === defaultLng ? path : `${path}?lang=${language}`;
}
