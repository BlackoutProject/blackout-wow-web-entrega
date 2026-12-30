import { NextResponse, type NextRequest } from "next/server";
import { publicLanguage } from "@/i18n/public-paths";
import { languageCookieName } from "@/i18n/settings";

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const language = publicLanguage(pathname, searchParams);
  if (!language || !["GET", "HEAD"].includes(request.method)) return NextResponse.next();

  // Override the language for this render only. A link preview or browser
  // prefetch must never change a visitor's stored preferences.
  request.cookies.set(languageCookieName, language);
  return NextResponse.next({ request: { headers: request.headers } });
}

export const config = {
  matcher: [{
    source: "/((?!api/|_next/|.*\\..*).*)",
    has: [{ type: "query", key: "lang" }],
  }],
};
