# bittencourt.dev

Personal engineering notebook and living build guides by Eduardo Bittencourt.

**Production:** https://bittencourt.dev

## Stack

- **Astro 5** (static output, deployed on Vercel)
- **Content Collections** (Zod-validated Markdown / MDX)
- **Expressive Code** (build-time syntax highlighting, light/dark themes)
- **i18n routing:** English default (`/`, `/[slug]`, `/about`, `/rss.xml`) and Portuguese localized (`/pt`, `/pt/[slug]`, `/pt/sobre`, `/pt/rss.xml`)
- **Impeccable** (project-scoped design skill in `.agents/skills/impeccable`)

## Running locally

```bash
corepack pnpm install
corepack pnpm dev        # https://bittencourt.local (via Portless)
corepack pnpm dev:direct # Astro dev server directly
corepack pnpm build      # astro check && astro build
```

## Adding or updating a living guide

Each project lives in one directory under `src/content/projects/<slug>/` with shared assets:

```text
src/content/projects/my-project/
├── en.md
├── pt.md
├── diagram.svg
└── photo.png
```

Update the main prose in place as the project evolves and append a short entry to the `updates` list in frontmatter alongside `updatedAt`.
