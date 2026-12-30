import type { MetadataRoute } from "next";
import { publicPaths, localizedPath } from "@/i18n/public-paths";
import { supportedLngs } from "@/i18n/settings";
import { withBaseUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPaths.flatMap((path) =>
    supportedLngs.map((language) => ({ url: withBaseUrl(localizedPath(path, language)) }))
  );
}
