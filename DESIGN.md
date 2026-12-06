# Design System — bittencourt.dev

Surface mode: **Read** (long-form technical guides and project index).

## Direction

Ultra-spartan black-on-white technical notebook. Zero visual ornament, zero shadows, zero card containers. Hierarchy comes strictly from type size, weight, whitespace, hairline rules, and underlined links.

## Palette & Tokens

Light mode (default):
- `--bg: #ffffff`
- `--bg-subtle: #f6f6f6` (code blocks, inline code)
- `--fg: #111111` (primary ink, >18:1 contrast)
- `--fg-muted: #555555` (secondary metadata, >7:1 contrast)
- `--fg-subtle: #666666` (dates, separators, >5.7:1 contrast)
- `--border: #e5e5e5`
- `--border-strong: #cccccc`
- `--link-underline: #b5b5b5`
- `--selection-bg: #111111` / `--selection-fg: #ffffff`

Dark mode (`@media (prefers-color-scheme: dark)`):
- `--bg: #0f0f0f`
- `--bg-subtle: #181818`
- `--fg: #ededed`
- `--fg-muted: #a3a3a3`
- `--fg-subtle: #8a8a8a`
- `--border: #262626`
- `--border-strong: #3a3a3a`
- `--link-underline: #525252`
- `--selection-bg: #ededed` / `--selection-fg: #0f0f0f`

## Typography

- **Body & headings:** system sans stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`) for instant load and familiar native legibility.
- **Code & tabular values:** system monospace (`ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`).
- **Measure:** `68ch` max reading column (`~680px`).
- **Rhythm:** `1rem` (16px) body at `1.68` line-height; headings use `text-wrap: balance` and have noticeably more top margin than bottom margin.
- **Numerals:** `font-variant-numeric: tabular-nums` on dates, tables, and changelog rows.

## Browser Surfaces

- Custom `::selection` inverting foreground/background.
- Crisp `2px solid var(--fg)` `:focus-visible` outlines with `3px` offset.
- Consistent `text-underline-offset: 3px` and `text-decoration-thickness: 1px` on links.
