import type { MetadataRoute } from "next";

import { isProductionOrigin, siteUrl } from "@/lib/env";

/**
 * Prévia indexada concorre com o site real por conteúdo duplicado, e o sintoma
 * só aparece no resultado de busca, semanas depois.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isProductionOrigin) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: new URL("/sitemap.xml", siteUrl).toString(),
  };
}
