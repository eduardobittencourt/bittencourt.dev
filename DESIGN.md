# bittencourt.dev design system

Surface mode: Read (long-form technical guides and project index). Tokens and rules live in `src/styles/global.css`.

## Direction

An ultra-spartan, black-on-white technical notebook with no shadows, card containers, or visual ornament. Hierarchy comes from type size, weight, whitespace, hairline rules, and underlined links.

## Palette and tokens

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

- Body and headings use the system sans stack (`--font-sans`: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`) so text loads immediately with no web font download.
- Code and monospace values use `--font-mono` (`ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace`).
- The reading column caps at `--measure: 68ch` (`~680px`).
- Body text is `16px` (`1rem`) with `1.68` line-height. Headings use `text-wrap: balance` and have more top margin than bottom margin.
- Dates, tables, and changelog rows use `font-variant-numeric: tabular-nums`.

## Browser surfaces

- `::selection` inverts foreground and background via `--selection-bg` and `--selection-fg`.
- `:focus-visible` uses a `2px solid var(--fg)` outline with `3px` offset.
- Links use `text-underline-offset: 3px` and `text-decoration-thickness: 1px`.
