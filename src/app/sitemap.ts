import type { MetadataRoute } from "next";

import { caseIds } from "@/content";
import { siteUrl } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", "/carreira", ...caseIds.map((id) => `/trabalho/${id}`)];

  return paths.map((path) => ({
    url: new URL(path, siteUrl).toString(),
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
