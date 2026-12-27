---
title: "Multi-Entity Tile for Home Assistant"
summary: "Zero-dependency Home Assistant Lovelace card that subclasses hui-tile-card to combine independent icon, title, state, and control entities with deduplicated condition observers, in-place state colors, and native Tile visual editing."
publishedAt: 2026-12-27
updatedAt: 2026-12-27
status: "in-use"
disciplines:
  - home-assistant
  - typescript
  - homelab
repos:
  - label: "multi-entity-tile-ha"
    url: "https://github.com/eduardobittencourt/multi-entity-tile-ha"
    status: "public"
updates:
  - date: 2026-12-26
    note: "Released 0.3.0 with per-state colors and ordered color_rules, per-state visibility and hide_unknown/hide_unavailable filters, configurable control columns (features_columns 1 to 4), native Tile YAML import, row duplication, live condition preview, missing-entity warnings, strict TypeScript migration, and 100-card Home Assistant benchmarks."
  - date: 2026-12-21
    note: "Released 0.2.0 with an Interactions panel using native ui_action pickers, a dedicated Displayed states panel with entity-scoped attributes and drag/keyboard reordering, hass.localize delegation, and sun.sun and zone update tracking."
  - date: 2026-12-21
    note: "Released 0.1.2 keeping visible controls bound to their configured entities across visibility changes, keeping legacy action buttons disabled while running, and adding an annotated screenshot and six-card YAML gallery."
  - date: 2026-11-29
    note: "Released 0.1.1 aligning the visual editor with the native Tile editor, allowing control groups below the header after an inline feature, and preserving saved visibility conditions if the native condition editor fails to load."
  - date: 2026-11-29
    note: "Released 0.1.0 of custom:multi-entity-tile with independent icon, title, state, and native Tile control sources, per-control visibility conditions, selective hass filtering, and English and Brazilian Portuguese localization."
---

Home Assistant's built-in Tile card binds its icon, title, state line, tap target, and feature widgets to a single entity. Real appliances and rooms rarely fit into one entity. A standing desk exposes a cover for height, a lock for the physical keypad, a height sensor, and three button entities for memory slots. A washer-dryer splits its cycle phase, percentage, remaining time, cycle selector, toggle, and start button across half a dozen entities. Spreading those across separate Tile cards burns dashboard space, while rebuilding a Tile lookalike from scratch drifts from Home Assistant's spacing, icons, themes, and feature widgets whenever the frontend changes.

[multi-entity-tile-ha](https://github.com/eduardobittencourt/multi-entity-tile-ha) (`v0.3.0`) solves this by subclassing Home Assistant's native `hui-tile-card` directly. It lets you wire separate entities to the icon (`icon_entity`), title (`title_entity`), more-info target (`more_info_entity`), displayed states (`states`), and native Tile control groups (`controls`), with per-entry visibility conditions and conditional state colors. It requires Home Assistant `2026.11.3` or newer and installs through **Settings > Marketplace** as a single prebuilt JavaScript module with zero runtime dependencies.

![Anatomy of a Multi-Entity Tile in Home Assistant, showing separate entity sources for the icon, title, state line, inline control, and conditional controls](./multi-entity-tile-anatomy.png)

## Architecture and the five custom elements

The card compiles from 19 strict TypeScript modules under `src/` into one tracked IIFE bundle (`multi-entity-tile.js`) using `esbuild`. Custom element tag names live in `src/tags.ts`, modules have no runtime imports back into the entry point, and Oxlint rejects `any`, correctness errors, and import cycles. TypeScript compiles with `strict`, `noUncheckedIndexedAccess`, `erasableSyntaxOnly`, and `verbatimModuleSyntax`.

![Architecture of Multi-Entity Tile showing selective hass filtering, deduplicated ConditionPool observers, the hui-tile-card subclass renderer, and per-entity feature wrappers](./architecture.svg)

At runtime, the bundle registers five custom elements inside Home Assistant's frontend:

| Element | Source module | Role |
| --- | --- | --- |
| `multi-entity-tile` | `src/multi-entity-tile.ts` | Public card element. Validates YAML, filters `hass` updates, manages visibility and color observers, reports grid size, and mounts the inner renderer. |
| `multi-entity-tile-renderer` | `src/runtime/tile-renderer.ts` | Subclass of Home Assistant's `hui-tile-card`. Maps multi-entity sources to native Tile config, renders custom state lines, updates colors in place, and adjusts control column layouts. |
| `multi-entity-tile-feature` | `src/runtime/feature.ts` | Feature wrapper mounted inside `hui-card-features`. Delegates native features to `hui-card-feature` with an explicit `{ entity_id }` context or renders `ha-control-button` for legacy controls. |
| `multi-entity-tile-visibility` | `src/visibility/observer.ts` | Hidden observer element wrapping `hui-card`'s native condition mixin, with a self-contained fallback evaluator when the mixin is absent. |
| `multi-entity-tile-editor` | `src/editor/editor.ts` | Visual editor registered lazily on first `getConfigElement()` call, reusing Home Assistant's native form, sortable, feature, and visibility editors. |

The card runs strictly inside the authenticated Lovelace session, makes no external network requests, validates incoming configs at runtime (`validateConfig`, `validateState`, `validateControl`), and writes user strings through DOM APIs (`textContent`, element properties, and attributes) without `innerHTML` interpolation. Static HTML templates in `src/editor/templates.ts` are created once per browser session and cloned by each editor instance.

### Bundle size

`scripts/bundle.ts` bundles `src/multi-entity-tile.ts` with `esbuild` targeting `es2022` and generates external source maps only for local coverage mapping. Running `npm run size` measures all four combinations of minification and tree shaking in memory (raw bytes include the generated file banner and exclude source maps):

| Minify | Tree shaking | Raw bytes | Gzip bytes |
| --- | --- | ---: | ---: |
| `false` | `false` | 148,658 | 32,119 |
| `false` | `true` | 148,406 | 32,095 |
| `true` | `false` | 82,985 | 24,316 |
| `true` | `true` | 82,895 | 24,298 |

The tracked `multi-entity-tile.js` ships with both minification and tree shaking enabled (`82,895` bytes raw, `24,298` bytes gzipped).

## Subclassing `hui-tile-card` and multi-column controls

When the first card mounts, `loadNativeTile()` calls `window.loadCardHelpers()` if `hui-tile-card` is not yet registered, requests a stub tile element so Home Assistant loads the native class, and awaits `customElements.whenDefined("hui-tile-card")`. `registerTileRenderer` then defines `multi-entity-tile-renderer` as a subclass of that native constructor.

This gives the card Home Assistant's native Tile visuals, theme variables, icon badges, and interaction handlers automatically, while letting the adapter override only the places where Home Assistant assumes a single entity:

- `configure()` sets the native Tile's `entity` to `icon_entity` (falling back to `entity`) so icon rendering and state-color defaults follow the icon source, then resolves `title_entity` inside `willUpdate()` via `hass.formatEntityName()` and points `more-info` actions at `more_info_entity` when no explicit action entity is set.
- `configureStates()` lets the native Tile render its own state line when every state entry uses the icon entity with no labels, colors, visibility rules, or value filters. Otherwise it hides the native state line and mounts a single `<span>` owned by the adapter inside `ha-tile-info`'s `secondary` slot, rendering one `<state-display>` per visible state separated by ` · `. Because Home Assistant's `<state-display>` reads `stateObj.entity_id` unconditionally and throws when an entity disappears, `#syncStateField()` unmounts the element whenever `stateObj` is undefined.
- Every control group is wrapped in `multi-entity-tile-feature` (`entityFeature()`), passing `{ entity_id: control.entity }` directly to `hui-card-feature` so native sliders, selects, toggles, lock commands, and buttons control any entity on the same Tile. Legacy control types (`button`, `toggle`, `action`, `more-info`) render full-width `ha-control-button` elements, and a `WeakMap` (`pendingLegacyActions`) keeps a running action disabled even if a visibility change remounts the Tile mid-call.
- In the renderer constructor, wrapping `_featureLayout` and `_featureRows` adds configurable control columns (`features_columns` from `1` to `4`, or automatic: up to 3 columns below an inline feature and 1 column in `bottom` and `vertical` layouts). When fewer controls are visible than `features_columns`, the count shrinks to the visible count so buttons stretch across the full row. Because Home Assistant's native stylesheet only declares grids up to two columns, `updated()` sets `gridTemplateColumns` to `repeat(N, minmax(0px, 1fr))` whenever `features.columns > 2`.

Extending internal hooks carries one explicit trade-off: if a future Home Assistant release renames or removes `_featureLayout` or `_featureRows`, custom column layouts fall back to native Tile layout until the adapter updates.

![Six Multi-Entity Tile cards captured in Home Assistant covering a robot vacuum, washer-dryer, 3D printer, electric car, solar and battery inverter, and air purifier](./multi-entity-tile-examples.png)

## Selective `hass` filtering and deduplicated observers

Home Assistant passes a fresh `hass` object to every card on every state change across the entire instance. Forwarding every snapshot blindly to a Tile and a dozen condition watchers adds up quickly on busy dashboards.

`MultiEntityTile` narrows updates at two layers:

1. The card tracks only the entity IDs currently displayed by the mounted Tile (`entity`, `icon_entity`, `title_entity`, `more_info_entity`, visible `states`, and visible `controls`). State changes on unrelated entities, or on entities used only by currently hidden entries, never write `tile.hass`. States with `hide_unknown` or `hide_unavailable` (that are not already hidden by `visibility`) are tracked separately in `#valueFilterEntityIds` and checked only when their own entity changes.
2. `ConditionPool` (`src/visibility/pool.ts`) deduplicates `multi-entity-tile-visibility` observers per card by `JSON.stringify([meta.entity, conditions])`. State `visibility`, control `visibility`, and conditional `color_rules` with the same entity context and condition list share one observer element.

`src/visibility/dependencies.ts` extracts exact dependencies for each observer group: nested `and`/`or`/`not` branches, implicit entry entities, `entity_id`, `entity`, `zone`, `sun.sun` for `sun` conditions, entity references in `above` and `below` (filtering out quoted decimals like `"0.5"`), and Lovelace `state`/`state_not` entity comparisons. Groups with `location` conditions track `person.*` and either the named `zone.*` targets or all `zone.*` states when `active_zone` or area/label/floor/device selectors are used. All cards share one `WeakMap<HomeAssistant["states"], { people, zones }>` cache so each `hass.states` snapshot is scanned once per update across the whole view. Changes to shared context (`locale`, `language`, `localize`, `entities`, `devices`, `areas`, `floors`, `services`, `config`, `user`, `connected`, `themes`, `connection`) still reach the Tile and all observers.

`multi-entity-tile-visibility` subclasses `hui-card`'s prototype conditional mixin (`_conditionsVisible`, `setupConditionalListeners`) when available, supporting all native Home Assistant condition types (`state`, `numeric_state`, `user`, `screen`, `time`, `location`, `template`, `sun`, `zone`, `device`, `and`, `or`, `not`). If that mixin is absent, it falls back to a three-valued evaluator (`true`, `false`, `undefined`) covering `state`, `numeric_state`, `user`, `screen` (with `matchMedia` listeners), `and`, `or`, and `not`. Indeterminate results stay hidden, and negating `undefined` stays `undefined`.

The visibility mask stores controls first and states second:

- If only color rule results change, the card calls `tile.refreshColors(changed)` and never writes `tile.hass` or remounts DOM nodes.
- If only displayed states appear or disappear, the card calls `tile.setVisibleStates()` to refresh the secondary slot in place while keeping the Tile and its control widgets mounted.
- If visible controls change, the card remounts the Tile so native feature widgets never keep stale entity bindings by slot position, and dispatches `card-updated` whenever grid dimensions change so Lovelace Sections adjusts card height.

## In-place state colors without `card-mod` or Jinja

Each entry in `states` accepts a default `color` and an ordered `color_rules` list (`src/state-colors.ts`). A rule takes a color plus either one raw value comparison (`eq`, `ne`, `contains`, `below`, `above`, `gte`, `lte`, `between: [min, max]`) or a Home Assistant `conditions` list (the two cannot be mixed in one rule). Colors accept 28 named Home Assistant theme and palette tokens (resolved to CSS variables such as `var(--success-color, #4caf50)`) or `#RGB`/`#RRGGBB` hex values.

```yaml title="State colors combining a native charging condition with numeric thresholds"
type: custom:multi-entity-tile
entity: sensor.car_battery
states:
  - entity: sensor.car_battery
    label: Battery
    color: success
    color_rules:
      - conditions:
          - condition: state
            entity_id: binary_sensor.car_charging
            state: "on"
        color: blue
      - eq: unavailable
        color: grey
      - below: 20
        color: red
      - between: [20, 50]
        color: amber
```

Value rules inspect the raw state, attribute, or normalized timestamp (`last_changed`/`last-changed`, `last_updated`/`last-updated`) before localization and unit formatting. The first matching rule wins. Labels, ` · ` separators, and the Tile icon keep their own colors, and `refreshColors()` updates `style.color` directly on the rendered `<state-display>` element. No Jinja templates run on the Home Assistant server, and no `card-mod` stylesheet injection is needed.

## Visual editor, live condition preview, and native Tile import

The visual editor (`src/editor/editor.ts`) avoids custom form widgets where Home Assistant already ships one, reusing `ha-form`, `ha-sortable`, `hui-card-features-editor`, and a lazy-loaded `hui-card-visibility-editor` (`src/editor/visibility-loader.ts`). Standard labels delegate to `hass.localize` across all Home Assistant languages, while card-specific strings ship in English (`en`) and Brazilian Portuguese (`pt-BR`).

The editor is organized around separate **Displayed states**, **Controls**, and **Interactions** panels (`ui_action` pickers for tap, hold, and double-tap on both the card and icon), with entity-scoped attribute picking, drag-and-drop and keyboard reordering, one-click row duplication, and an **Active rule** badge in the state color editor. When you swap a control to an entity that does not support its current features, `FormDraft` keeps the last valid control active on the card until you replace or remove the incompatible features.

Each state and control row also runs its own `ConditionPool` observer to show a live **Hidden now** badge, while `src/editor/missing-entities.ts` checks referenced entities across card targets, states, controls, `visibility`, and `color_rules` and displays a non-blocking warning banner and row badges for missing IDs. Literal `state` and `state_not` comparison values are skipped on purpose so plain state strings do not trigger false warnings.

Dashboard edit preview shows every state and control by default so hidden entries stay editable. Turning on **Preview live conditions** (`src/runtime/preview-conditions.ts`) registers a cloned `CardConfig` snapshot in an in-memory map for the current session; any connected preview card whose config matches via `sameConfig()` immediately evaluates `visibility` and `hide_unknown`/`hide_unavailable` live while staying `inert`, without modifying saved YAML.

To migrate an existing card, **Import from native Tile** (`src/import-tile.ts`) accepts `type: tile` YAML (or JSON when Home Assistant's YAML editor is unavailable). It converts `state_content` into `states[]`, moves native `features[]` into a `controls[]` group (adding `features_position: bottom` when omitted on non-vertical cards to keep native stacked placement, while leaving lists containing `custom:...` features untouched in top-level `features`), and strips `__proto__`, `constructor`, and `prototype` keys during cloning.

## Benchmarks

### Live Home Assistant benchmark (100 cards)

Measured against a live Home Assistant `2026.12.3` instance in headless Chromium (`1440x1000`, 5 interleaved runs per dashboard, 15 runs total, 0 page errors). Each dashboard rendered 100 cards across 10 sections (25 lights, 25 switches, 35 numeric sensors, and 15 binary sensors). Values are per-metric medians and depend on host hardware, browser, and entity count:

| Metric | Native Tile (100 cards) | Multi-Entity Tile (1:1 parity) | Multi-Entity Tile (rich mode) |
| --- | ---: | ---: | ---: |
| Load to 100 cards painted | 1,166 ms | 1,166 ms (0 ms) | 1,364 ms (+198 ms) |
| Main-thread JS (`ScriptDuration`) | 218 ms | 228 ms (+10 ms) | 278 ms (+60 ms) |
| Layout / Recalc Style | 60 / 67 ms | 63 / 68 ms | 90 / 101 ms |
| Total Blocking Time (TBT) | 295 ms | 303 ms (+8 ms) | 484 ms (+189 ms) |
| Post-GC JS heap | 20.97 MB | 21.18 MB (+0.21 MB) | 22.80 MB (+1.83 MB) |
| DOM + Shadow DOM nodes | 20,606 | 21,006 (+400) | 28,313 (+7,707) |
| 200 unrelated `hass` updates | 94.6 ms | 101.9 ms | 108.8 ms |
| 200 displayed-entity `hass` updates | 83.4 ms | 83.4 ms | 83.3 ms |

In rich mode, each of the 100 cards had a separate `icon_entity`, 2 `states` entries (`hide_unknown` / `hide_unavailable`, value rules, and Home Assistant `conditions` color rules), 3 `controls` entries (2 conditional), and multi-column `features_columns`: 200 states, 300 controls, and 300 condition groups on one view. At 1:1 parity, load time matched the native Tile card and 200 displayed-entity updates stayed within 0.1 ms across all three dashboards.

### Deterministic synthetic benchmark (CI)

Because wall-clock timings vary across CI runners, `npm run benchmark` (`test/benchmark.ts`) runs headless Chromium against the minified `multi-entity-tile.js` and asserts exact operation counts across 1,000 `hass` snapshots on a card with 8 visibility groups (9 controls, with 2 sharing the first gate):

| Scenario (1,000 `hass` snapshots) | Tile `hass` writes | Condition evaluations |
| --- | ---: | ---: |
| Unrelated entity updates (`sensor.other`) | 0 | 0 |
| Hidden control updates (`switch.item_0`) | 0 | 0 |
| Condition-only updates (unchanged result) | 0 | 1,000 |
| Primary entity updates (`light.desk`) | 1,000 | 0 |

The script also verifies that only 8 observer elements and 8 native listeners exist for the 9 controls, that the renderer instance stays mounted across all 4,000 updates, and that both controls sharing the first gate appear as soon as `binary_sensor.gate_0` turns `on`.

## Testing, coverage mapping, and CI

Node.js 24 runs the TypeScript test suite directly (`node --test test/*.test.ts`) without a separate test bundler. The repository contains 114 tests across 8 files: 76 headless Chromium tests in `test/tile.test.ts` running against the minified bundle and synthetic Home Assistant custom elements (`test/tile-fixture.ts`), plus 38 Node unit and tooling tests covering configuration validation (`config.test.ts`), native Tile imports (`import-tile.test.ts`), state color matching (`state-colors.test.ts`), bundle integrity (`build.test.ts`), source-mapped coverage (`coverage.test.ts`), and release automation (`release-checks.test.ts`, `publish-release.test.ts`).

Invalid state and control fixtures in `test/tile.test.ts` use `@ts-expect-error` so `npm run check` confirms compile-time rejection while Chromium confirms runtime rejection against the built bundle.

```sh title="Local validation, coverage, bundle size, and synthetic benchmark commands"
npm ci --ignore-scripts
npm run check           # oxlint + tsc + node --check + stale-bundle verification
npm test                # build + 114 Node and headless Chromium tests
npm run test:coverage   # Node coverage + unminified browser coverage mapped via v8-to-istanbul
npm run size            # raw and gzip sizes across minify/tree-shaking combinations
npm run benchmark       # deterministic 1,000-snapshot operation-count check
```

Minification can collapse executed and unexecuted statements onto the same line and hide gaps in V8 coverage. `npm run test:coverage` therefore runs the full suite against the minified bundle first, collects Node coverage for `scripts/*.ts`, then re-runs `test/tile.test.ts` against an unminified `.build/coverage.js` built from the same entry point, maps V8 ranges back to `src/*.ts` with `v8-to-istanbul` (`test/coverage.ts`), and merges both LCOV files for SonarQube Cloud.

In GitHub Actions, third-party actions are pinned to full commit SHAs with allowlist enforcement, dependencies install with `npm ci --ignore-scripts`, workflows declare `permissions: contents: read` with `persist-credentials: false`, and CodeQL runs `security-extended` queries on JavaScript, TypeScript, and workflows. SonarQube scans run only on trusted same-repository refs with `-Dsonar.qualitygate.wait=true`, and releases pass through `scripts/verify-release-checks.ts`, which checks GitHub App IDs and successful main-push runs on the exact tagged commit before publishing the tracked `multi-entity-tile.js`.
