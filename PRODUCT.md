# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro 5 with static output deployed on Vercel, Markdown and MDX Content Collections with Zod validation, `astro-expressive-code`, and plain CSS with custom properties. No client-side framework runtime.

## Users

- Primary (builders and engineers): makers, Home Assistant users, and developers arriving from GitHub, forums, or search who want a reproducible guide covering hardware, firmware, 3D-printed enclosures, and automation.
- Primary (future Eduardo): personal technical reference for his own homelab builds, kept current as hardware and firmware change.
- Secondary (technical recruiters and hiring managers): engineers and recruiters reviewing Eduardo's background and career history on `/about` and `/pt/sobre`.

## Product Purpose

Publish Eduardo's homelab and engineering projects as build guides that stay current over time and link straight to their GitHub repositories. A short bio and career summary sit on the about page without taking focus from the guides.

## Positioning

Each project page brings electronics, embedded firmware, parametric 3D printing, protocol analysis, and Home Assistant integration into one guide. Pages get updated in place with a short changelog at the bottom, instead of freezing like a dated blog post or living in a separate wiki.

## Operating Context

- Guides are written in Markdown (`.md` by default, `.mdx` only when a page needs a custom component) under `src/content/projects/<slug>/{en,pt}.md`, next to their shared images and diagrams.
- The site is bilingual, with English at the root (`/`, `/[slug]`, `/about`, `/rss.xml`) and Portuguese under `/pt` (`/pt`, `/pt/[slug]`, `/pt/sobre`, `/pt/rss.xml`).
- Local development runs on the devbox via `corepack pnpm dev` (LAN port `4321`), and production deploys statically to Vercel at `https://bittencourt.dev`.

## Capabilities and Constraints

- Pages ship static HTML and CSS by default, with small inline scripts only for progressive enhancement such as the discipline filter on the home page.
- Hardware details, protocol notes, and test commands come directly from local project repositories. Private home secrets, internal IPs, and MAC addresses stay out of public guides.
- Each locale has its own RSS feed, and localized pages link to each other with `hreflang`.

## Brand Commitments

Black-on-white layout ("ultra-espartano"), direct copy, and automatic dark mode via `prefers-color-scheme`.

## Product Principles

1. Let typography, spacing, code blocks, and tables carry the page instead of decorative cards, gradients, or animations.
2. Edit the main text in place when a project changes, and append a short note to the changelog at the bottom.
3. Keep prose and diagrams in the guide, and leave executable firmware, YAML, tests, and CAD files in the linked GitHub repositories.
4. Publishing a new project should take one directory containing `en.md`, `pt.md`, and local images.
