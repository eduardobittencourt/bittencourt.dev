# bittencourt.dev

Eduardo Bittencourt's engineering notebook and living build guides, live at https://bittencourt.dev.

## Stack

- Astro 5 with static output, deployed on Vercel
- Astro Content Collections for Zod-validated Markdown and MDX
- Expressive Code for build-time syntax highlighting with light and dark themes
- i18n routing with English at the root (`/`, `/[slug]`, `/about`, `/rss.xml`) and Portuguese under `/pt` (`/pt`, `/pt/[slug]`, `/pt/sobre`, `/pt/rss.xml`)
- Impeccable project-scoped design skill in `.agents/skills/impeccable`

## Running locally

```bash
corepack pnpm install
corepack pnpm dev        # Astro dev server on LAN (port 4321)
corepack pnpm build      # astro check && astro build
```

## Adding or updating a guide

Each project lives in its own folder under `src/content/projects/<slug>/` alongside its shared assets:

```text
src/content/projects/my-project/
├── en.md
├── pt.md
├── diagram.svg
└── photo.png
```

When a project changes, edit the main text in place, update `updatedAt`, and append a short entry to the `updates` list in frontmatter.
