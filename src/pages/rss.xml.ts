import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { getCollection } from "astro:content";
import { UI, parseProjectId, projectPath, sortProjects } from "../lib/i18n";

export async function GET(context: APIContext) {
  const entries = sortProjects(
    await getCollection("projects", ({ id, data }) => {
      return parseProjectId(id).locale === "en" && !data.draft;
    }),
  );

  return rss({
    title: "bittencourt.dev",
    description: UI.en.siteDescription,
    site: context.site ?? "https://bittencourt.dev",
    items: entries.map((entry) => {
      const { slug } = parseProjectId(entry.id);
      return {
        title: entry.data.title,
        description: entry.data.summary,
        pubDate: entry.data.updatedAt ?? entry.data.publishedAt,
        link: projectPath(slug, "en"),
      };
    }),
    customData: "<language>en-us</language>",
  });
}
