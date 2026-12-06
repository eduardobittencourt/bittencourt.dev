import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const projects = defineCollection({
  loader: glob({
    pattern: "*/{en,pt}.{md,mdx}",
    base: "./src/content/projects",
  }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    status: z.enum(["in-use", "in-progress", "lab", "archived"]),
    disciplines: z.array(z.string()).min(1),
    repos: z
      .array(
        z.object({
          label: z.string(),
          url: z.string().url().optional(),
          status: z.enum(["public", "planned"]).default("public"),
        }),
      )
      .default([]),
    updates: z
      .array(
        z.object({
          date: z.coerce.date(),
          note: z.string(),
        }),
      )
      .default([]),
    draft: z.boolean().default(false),
  }),
});

export const collections = { projects };
