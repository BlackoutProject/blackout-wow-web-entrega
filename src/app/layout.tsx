import type { Metadata } from "next";
import { SiteAnalytics } from "@/components/SiteAnalytics";
import { DailyVisit } from "@/components/DailyVisit";
import localFont from "next/font/local";
import { BlackoutCursor } from "@/components/BlackoutCursor";
import { cookies } from "next/headers";
import "./globals.css";
import "./portal.css";
import "./warcraft.css";
import "./blackout.css";
import "./visual-refinements.css";
import "./cinematic-polish.css";
import "./warcraft-scenes.css";
import "./blackout-cinematic.css";
import "./information-design.css";
import "./blackout-color.css";
import "./blackout-steel.css";
import "./interaction-states.css";
import "./blackout-refinement.css";
import { AuthProvider } from "@/context/AuthContext";
import { InterfaceSoundProvider } from "@/components/InterfaceSound";
import { LanguageProvider } from "@/components/LanguageProvider";
import { languageCookieName, resolveAppLanguage, languageTag } from "@/i18n/settings";
import { SITE_TITLE, SITE_NAME, SITE_URL, SITE_DESCRIPTION } from "@/lib/seo";

const geistSans = localFont({src: [{path: '../../public/fonts/inter-400.woff2', weight: '400'}, {path: '../../public/fonts/inter-500.woff2', weight: '500'}, {path: '../../public/fonts/inter-600.woff2', weight: '600'}, {path: '../../public/fonts/inter-700.woff2', weight: '700'}], variable: '--font-geist-sans', display: 'swap'});
const cinzel = localFont({src: [{path: '../../public/fonts/cinzel-400.woff2', weight: '400'}, {path: '../../public/fonts/cinzel-600.woff2', weight: '600'}, {path: '../../public/fonts/cinzel-700.woff2', weight: '700'}], variable: '--font-cinzel', display: 'swap'});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  icons: {
    icon: [{ url: "/brand/blackout-mark-192.png", type: "image/png", sizes: "192x192" }],
    apple: [{ url: "/brand/blackout-180.png", type: "image/png", sizes: "180x180" }],
  },
  robots: { index: false, follow: false },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const lang = resolveAppLanguage(cookieStore.get(languageCookieName)?.value);

  return (
    <html lang={languageTag(lang)} data-scroll-behavior="smooth">
      <body
        className={`${geistSans.variable} ${cinzel.variable} antialiased`}
      >
        {process.env.VERCEL_ENV === "production" && <DailyVisit />}
        <LanguageProvider initialLanguage={lang}>
          <AuthProvider><InterfaceSoundProvider>{children}</InterfaceSoundProvider></AuthProvider>
        </LanguageProvider>
        <BlackoutCursor />
        {process.env.VERCEL_ENV === "production" && <SiteAnalytics />}
      </body>
    </html>
  );
}
