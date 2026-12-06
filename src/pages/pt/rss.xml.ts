import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { getCollection } from "astro:content";
import { UI, parseProjectId, projectPath, sortProjects } from "../../lib/i18n";

export async function GET(context: APIContext) {
  const entries = sortProjects(
    await getCollection("projects", ({ id, data }) => {
      return parseProjectId(id).locale === "pt" && !data.draft;
    }),
  );

  return rss({
    title: "bittencourt.dev (PT)",
    description: UI.pt.siteDescription,
    site: context.site ?? "https://bittencourt.dev",
    items: entries.map((entry) => {
      const { slug } = parseProjectId(entry.id);
      return {
        title: entry.data.title,
        description: entry.data.summary,
        pubDate: entry.data.updatedAt ?? entry.data.publishedAt,
        link: projectPath(slug, "pt"),
      };
    }),
    customData: "<language>pt-br</language>",
  });
}
