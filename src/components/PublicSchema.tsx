import { cookies } from "next/headers";
import { languageCookieName, languageTag, resolveAppLanguage, supportedLngs } from "@/i18n/settings";
import { localizedPath, type PublicPath } from "@/i18n/public-paths";
import { metadataTranslations } from "@/lib/metadata-copy";
import { BRAND_LOGO_PATH, SITE_DESCRIPTION, SITE_NAME, withBaseUrl } from "@/lib/seo";
import { FACEBOOK_PAGE_URL, TIKTOK_PROFILE_URL, X_PROFILE_URL, YOUTUBE_CHANNEL_URL } from "@/lib/site-config";

const spanishNames = {
  "/": SITE_NAME,
  "/servidor": "Servidor",
  "/como-conectarme": "Cómo conectarme",
  "/registro": "Crear cuenta",
  "/guia": "Comandos",
  "/armeria": "Armería",
  "/armeria/clasificaciones": "Clasificaciones",
  "/terminos-y-condiciones": "Términos y condiciones",
} satisfies Record<PublicPath, string>;

export async function PublicSchema({ path }: { path: PublicPath }) {
  const language = resolveAppLanguage((await cookies()).get(languageCookieName)?.value);
  const trail: PublicPath[] = path === "/armeria/clasificaciones" ? ["/", "/armeria", path] : ["/", path];
  const schema = path === "/" ? {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": withBaseUrl("/#website"),
    name: SITE_NAME,
    alternateName: ["Blackout WoW", "Blackout-WoW 255"],
    url: withBaseUrl("/"),
    description: language === "es" ? SITE_DESCRIPTION : metadataTranslations["/"][language].description,
    inLanguage: supportedLngs.map(languageTag),
    publisher: {
      "@type": "Organization",
      "@id": withBaseUrl("/#organization"),
      name: SITE_NAME,
      url: withBaseUrl("/"),
      logo: {
        "@type": "ImageObject",
        url: withBaseUrl(BRAND_LOGO_PATH),
        width: 512,
        height: 512,
      },
      sameAs: [YOUTUBE_CHANNEL_URL, FACEBOOK_PAGE_URL, TIKTOK_PROFILE_URL, X_PROFILE_URL],
    },
  } : {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((route, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: route === "/" || language === "es" ? spanishNames[route] : metadataTranslations[route][language].title,
      item: withBaseUrl(localizedPath(route, language)),
    })),
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{
    __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
  }}/>;
}
