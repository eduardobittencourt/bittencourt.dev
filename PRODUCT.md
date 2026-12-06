# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro 5 (static output, deployed on Vercel), Markdown/MDX Content Collections with Zod validation, astro-expressive-code, plain CSS with custom properties, zero client-side framework runtime.

## Users

- **Primary — Builders and engineers:** makers, Home Assistant users, and developers landing from GitHub, forums, or search who want a complete, reproducible guide spanning hardware, firmware, 3D-printed enclosures, and automation.
- **Primary — Future Eduardo:** technical reference and living documentation of his own homelab projects, updated as hardware and firmware evolve.
- **Secondary — Technical recruiters and hiring managers:** engineers or recruiters checking Eduardo's background, engineering craft, and career timeline via `/about` (`/pt/sobre`).

## Product Purpose

Centralize multidisciplinary homelab and engineering projects in living build guides that stay accurate over time and link directly to their source repositories on GitHub, while keeping a concise professional bio and career summary accessible without overshadowing the content.

## Positioning

Each project page is a living, multi-layer build guide (electronics, embedded firmware, parametric 3D printing, protocol analysis, Home Assistant integration) updated in place with a short changelog rather than a frozen blog post or a separate wiki.

## Operating Context

- Authored in Markdown (`.md` by default; `.mdx` only when a post needs a custom component) in `src/content/projects/<slug>/{en,pt}.md`, co-located with shared images and diagrams.
- Bilingual: English is the default locale (`/`, `/[slug]`, `/about`, `/rss.xml`); Portuguese is localized under `/pt` (`/pt`, `/pt/[slug]`, `/pt/sobre`, `/pt/rss.xml`).
- Developed locally on the devbox via Portless (`https://bittencourt.local`) and deployed statically to Vercel on `https://bittencourt.dev`.

## Capabilities and Constraints

- Static HTML/CSS by default; minimal inline script only for progressive enhancement (e.g. home discipline filter).
- Real hardware details, protocols, and test commands come directly from local project repositories; private home secrets, internal IPs, and MAC addresses stay out of public guides.
- RSS feeds per locale and `hreflang` links between localized pages.

## Brand Commitments

- Minimalist, content-first black-on-white aesthetic ("ultra-espartano"), direct to the point, with automatic dark mode via `prefers-color-scheme`.

## Product Principles

1. **Content over chrome:** typography, reading rhythm, code blocks, and tables carry the page; no decorative cards, gradients, or animation noise.
2. **Living truth:** update the main text in place when a project evolves and log changes concisely at the bottom.
3. **Single source per project:** prose and diagrams live in the guide; executable firmware, YAML, tests, and CAD files live in linked GitHub repositories.
4. **Low friction to publish:** adding a project means creating one folder with `en.md`, `pt.md`, and local images.
