import { defineConfig } from "astro/config";
import expressiveCode from "astro-expressive-code";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import { rehypeInlineCodeWbr } from "./src/lib/rehype-inline-code-wbr.ts";

export default defineConfig({
  site: "https://bittencourt.dev",
  output: "static",
  markdown: {
    rehypePlugins: [rehypeInlineCodeWbr],
  },
  i18n: {
    defaultLocale: "en",
    locales: ["en", "pt"],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [
    expressiveCode({
      themes: ["github-light", "github-dark"],
      useDarkModeMediaQuery: true,
      styleOverrides: {
        borderRadius: "3px",
        borderColor: "var(--border)",
        codeFontFamily: "var(--font-mono)",
        codeFontSize: "0.875rem",
        codeLineHeight: "1.6",
        frames: {
          shadowColor: "transparent",
          frameBoxShadowCssValue: "none",
          editorActiveTabBorderColor: "var(--border)",
          editorTabBarBorderBottomColor: "var(--border)",
        },
      },
    }),
    mdx(),
    sitemap({
      i18n: {
        defaultLocale: "en",
        locales: {
          en: "en-US",
          pt: "pt-BR",
        },
      },
    }),
  ],
});
