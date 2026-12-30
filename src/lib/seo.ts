import type { Metadata } from "next";
import { isPublicPath, localizedPath } from "@/i18n/public-paths";
import { defaultLng, languageTag, locales, supportedLngs, type AppLanguage } from "@/i18n/settings";

export const SITE_NAME = "Blackout-WoW";
export const SITE_TITLE = "Blackout-WoW | Servidor WoW 255 Custom · WotLK 3.3.5a";
export const SITE_DESCRIPTION =
  "Sube al nivel 255 en Blackout-WoW, servidor privado de WoW WotLK 3.3.5a. Avanza del T1 al T35 en 35 raids y compite en arenas y campos de batalla.";
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
  "https://blackout-wow.com";

/** Keywords base reutilizables en páginas indexables. */
export const SITE_KEYWORDS = [
  "Blackout WoW",
  "servidor WoW privado",
  "WotLK",
  "Wrath of the Lich King",
  "WoW 3.3.5a",
  "servidor custom",
  "WoW nivel 255",
  "WoW Tier 35",
  "WoW Latinoamérica",
  "private WoW server",
  "custom WoW server level 255",
] as const;

export const OG_IMAGE_PATH = "/brand/blackout-255.jpg";
const OG_IMAGE_ALT = SITE_NAME + " · Custom 255 · WotLK 3.3.5a · PvE & PvP";
export const BRAND_LOGO_PATH = "/brand/blackout-512.png";

export function withBaseUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalizedPath}`;
}

type BuildPageMetadataOptions = {
  /** Segmento de título; el layout raíz añade la marca salvo en títulos absolutos. */
  title: string;
  absoluteTitle?: boolean;
  description: string;
  /** Ruta canónica, ej. `/login` */
  pathname: string;
  keywords?: string[];
  /** Login, cuenta, dashboard, etc. */
  noIndex?: boolean;
  language?: AppLanguage;
};

/**
 * Metadata coherente: canonical, Open Graph, Twitter y robots.
 * Usar en layouts y páginas con `metadata` estático.
 */
export function buildPageMetadata({
  title,
  absoluteTitle = false,
  description,
  pathname,
  keywords,
  noIndex = false,
  language = defaultLng,
}: BuildPageMetadataOptions): Metadata {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const publicPath = !noIndex && isPublicPath(path) ? path : null;
  const canonical = withBaseUrl(publicPath ? localizedPath(publicPath, language) : path);
  const languages = publicPath ? {
    ...Object.fromEntries(supportedLngs.map((lang) => [
      languageTag(lang), withBaseUrl(localizedPath(publicPath, lang)),
    ])),
    "x-default": withBaseUrl(publicPath),
  } : undefined;
  const ogTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`;
  const mergedKeywords = keywords?.length
    ? [...new Set([...SITE_KEYWORDS, ...keywords])]
    : [...SITE_KEYWORDS];

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    keywords: mergedKeywords,
    alternates: noIndex ? null : { canonical, languages },
    openGraph: {
      type: "website",
      locale: locales[language].replace("-", "_"),
      alternateLocale: publicPath ? supportedLngs.filter(lang => lang !== language)
        .map(lang => locales[lang].replace("-", "_")) : undefined,
      siteName: SITE_NAME,
      title: ogTitle,
      description,
      url: canonical,
      images: [
        {
          url: withBaseUrl(OG_IMAGE_PATH),
          width: 1200,
          height: 630,
          alt: OG_IMAGE_ALT,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      images: [{ url: withBaseUrl(OG_IMAGE_PATH), alt: OG_IMAGE_ALT }],
      site: "@Blackoutwow255",
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
          googleBot: {
            index: false,
            follow: false,
            noimageindex: true,
            "max-video-preview": -1,
            "max-image-preview": "none",
            "max-snippet": -1,
          },
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
  };
}
