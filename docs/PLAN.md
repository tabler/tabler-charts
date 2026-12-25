# Plan: a modern SVG chart library — `@tabler/charts`

## Context
Goal: a light chart library with no runtime dependencies that renders plain SVG,
is styled entirely with CSS, and has official adapters for React, Vue and Bootstrap
plus a Web Component (`<tabler-chart>`, which covers Svelte/Angular/Astro/plain HTML).
Repo: `~/htdocs/tabler-charts`, packages in the `@tabler` scope.
Advantages over Chart.js / ApexCharts / Recharts: size (goal: core < 12 kB gzip),
SSR without a DOM, theming 100% through CSS custom properties, native dark mode support,
accessibility (a11y) and tree-shaking per chart type.

## Architecture rules
1. **Zero runtime dependencies.** Dev dependencies (TypeScript, bundler, tests) are fine.
2. **The core is a pure function:** `options + data + size → VNode tree`.
   Chart logic has no access to the DOM → it works in SSR, Node, workers and tests.
3. **Two renderers of the same tree:**
   - `renderToString(vnode)` – SSR / export of static SVG,
   - `mount/patch(el, vnode)` – a micro-reconciler with keys (it reuses nodes,
     so CSS transitions on attributes/`d` work "for free").
4. **Styling through CSS, not through JS options.** Every element gets
   semantic classes (`.tc-series`, `.tc-series-0`, `.tc-bar`, `.tc-axis-x`,
   `.tc-grid`, `.tc-tooltip`…) and `data-*` attributes. Colors/widths/fonts/animations
   are CSS variables (`--tc-color-1…n`, `--tc-grid-color`, `--tc-font`, `--tc-duration`).
   JS options are only for data and structure.
5. **Tree-shaking:** every chart type is a separate export (`import { line } from '@tabler/charts/line'`),
   `sideEffects` only for CSS files, ESM-first (+ CJS and IIFE/UMD for the CDN and Bootstrap).
6. **Responsiveness:** `viewBox` + one shared `ResizeObserver`, rendering in `requestAnimationFrame`
   (many updates batched into one frame).
7. **Accessibility:** `role="img"`, `<title>`/`<desc>`, an optional hidden data table,
   keyboard navigation over the points, `prefers-reduced-motion`.

## Repo structure (pnpm workspace monorepo)
```
packages/
  core/        @tabler/charts    – engine + chart types + default CSS
  react/       @tabler/charts-react     – components + hook
  vue/         @tabler/charts-vue       – Vue 3 components
  bootstrap/   @tabler/charts-bootstrap – mapping of BS variables + data API + SCSS
  elements/    @tabler/charts-elements  – Web Component <tabler-chart>
apps/
  docs/        playground / documentation (Vite) – deployed to Vercel
```

### `packages/core/src`
- `vnode.ts` – `h(tag, attrs, children, key)`, types.
- `render/string.ts` – serialization to an SVG string (escaping).
- `render/dom.ts` – mount + keyed patch (createElementNS, attribute diff, children by key).
- `scales/` – `linear`, `band`, `time`, `log`; `nice()` + tick generator.
- `shapes/` – path generators: `line`, `area`, curves (`linear`, `monotoneX`, `step`),
  `arc` (pie/donut), rounded rectangles.
- `format.ts` – number/date formatting through `Intl` (zero cost, localization for free).
- `layout.ts` – works out the padding for axes/legend.
- `components/` – `axis`, `grid`, `legend`, `tooltip` (an HTML overlay positioned with CSS),
  `crosshair`, `annotations`.
- `charts/` – `line`, `area`, `bar` (grouped/stacked/horizontal), `pie`/`donut`,
  `scatter`, `sparkline`; later: `radar`, `heatmap`, `gauge`, `combo`.
- `chart.ts` – the `Chart` class: `new Chart(el, config)`, `.update(partial)`, `.setData()`,
  `.destroy()`, events (`on('hover' | 'click' | 'legend-toggle')`), interactions
  (event delegation – one listener on the SVG, hit testing by the nearest X/binary search).
- `styles/charts.css` – base styles built on CSS variables, dark mode through
  `prefers-color-scheme` and `[data-theme="dark"]`, entrance animations (`stroke-dashoffset`,
  `transform: scaleY` for bars), `@media (prefers-reduced-motion)`.

### API example (target)
```js
import { Chart } from '@tabler/charts'
import { line } from '@tabler/charts/line'
import '@tabler/charts/style.css'

new Chart('#el', {
  type: line,
  data: { labels: [...], series: [{ name: 'Sales', values: [...] }] },
  axes: { y: { format: { style: 'currency', currency: 'PLN' } } },
  curve: 'monotone',
})
```
```css
.my-chart { --tc-color-1: oklch(65% .2 250); --tc-stroke-width: 3px; }
.my-chart .tc-series-1 .tc-line { stroke-dasharray: 4 4; }
```

## Adapters
- **React (`@tabler/charts-react`):** `<LineChart data=… />`, `<BarChart />`… + `useChart()`.
  SSR: the component renders the result of `renderToString` through `dangerouslySetInnerHTML`
  on the server and hydrates a `Chart` instance on the client (no flicker). Supports
  React 18/19, `'use client'` only in the interactive part.
- **Vue (`@tabler/charts-vue`):** components with `<script setup>`, reactive `props` → `chart.update()`
  through `watch` (deep, throttled with rAF), emitted events, Nuxt SSR support.
- **Bootstrap (`@tabler/charts-bootstrap`):**
  - CSS that maps `--tc-color-*` to `--bs-primary`, `--bs-success`…, the font to `--bs-body-font-family`,
    dark mode through `[data-bs-theme="dark"]`,
  - SCSS with mixins/variables for Bootstrap builds,
  - a data API without JS: `<div data-tc-chart="line" data-tc-src="/api/sales.json">`
    initialized automatically (MutationObserver optional), an IIFE build for the CDN,
  - also a preset for Tabler (`--tblr-*`, `[data-bs-theme]`).
- **Web Component (`@tabler/charts-elements`):** `<tabler-chart type="line">`
  - data through a property (`el.data = {...}`), a JSON attribute (`data-json`) or a `<script type="application/json">` inside,
  - **light DOM by default** (global CSS and variables work without `::part`), an optional
    shadow DOM mode with `::part()` and a stylesheet injected through `adoptedStyleSheets`,
  - `observedAttributes` → `update()`, events as `CustomEvent` (`tc-hover`, `tc-click`),
  - lazy registration (`customElements.define` only once, no side effects when importing
    types), SSR through Declarative Shadow DOM / `renderToString` placed in the light DOM,
  - a separate IIFE build for a `<script>` from the CDN – "paste it and it works".

## Performance
- One `ResizeObserver` and one rAF scheduler for all instances.
- Keyed patch instead of rebuilding the SVG → no GC churn, smooth transitions.
- For large series: LTTB decimation (an optional module) and binary search on hover.
- Numbers in paths rounded to 2 decimal places → smaller DOM/string.
- A size budget enforced in CI (`size-limit` or our own gzip script).

## Tooling
- TypeScript 7 (strict, `isolatedDeclarations`), build: tsdown (ESM/CJS/IIFE + `.d.ts`), shared settings in `tsdown.config.base.ts`.
- Lint + formatting: Biome (`pnpm lint`, `pnpm format`), `pnpm check` = lint + typecheck + tests.
- Tests: Vitest (scales, path generators, `renderToString` snapshots),
  Playwright for visual and interaction tests in `apps/docs`.
- Changesets for package versioning, GitHub Actions: lint, test, size, build.

## Stages (roadmap)
1. **M1 – Foundation:** monorepo, `vnode` + both renderers, linear/band scales, axes, grid,
   `line`/`area`/`bar` charts, base CSS with variables, playground.
2. **M2 – Interactions:** tooltip, crosshair, legend with series toggle, events, animated
   data updates, a11y (keyboard, data table).
3. **M3 – More types:** pie/donut, scatter, sparkline, stacked/horizontal bar, time scale.
4. **M4 – Adapters:** Web Component (first – the thinnest layer, it tests the `Chart` API),
   then React, Vue, Bootstrap/Tabler (CSS + data API) + SSR examples (Next, Nuxt, Astro).
5. **M5 – Polish:** docs, visual tests, size budget, release of 0.1.0 on npm (release on hold, see step 40).
6. **Later:** radar, heatmap, gauge, combo, zoom/brush, PNG export, plugins.

## Steps and commits
Rule: 1 step = 1 commit (Conventional Commits), and every commit leaves the repo
green (`pnpm build && pnpm test` passes). End of a stage = a working tag / a short summary.

### M0 – Repo skeleton
- [x] 1. `chore: init monorepo` – pnpm workspace, `.gitignore`, `.editorconfig`, LICENSE (MIT), README.
- [x] 1a. `chore: set up vercel deployment` – the `tabler-charts` project (codecalm) on Vercel, Root Directory `apps/docs`, a placeholder page; auto-deploy from GitHub.
- [x] 2. `chore: add typescript and build tooling` – `tsconfig.base.json`, tsdown, `build`/`dev` scripts.
- [x] 3. `chore: add vitest, lint and formatting` – Vitest, Biome, the `check` script.
- [x] 4. `chore(core): scaffold @tabler/charts package` – `package.json` with `exports`, `sideEffects` only for CSS, an empty `index.ts` (exports `VERSION`), a smoke test, `lint:pkg` (publint + attw).
- [x] 5. `ci: add github actions workflow` – install, lint, typecheck, test, build, lint:pkg.

### M1 – Rendering foundation
- [x] 6. `feat(core): add vnode and h() helper` + tests.
- [x] 7. `feat(core): add string renderer` – `renderToString`, escaping, snapshot tests.
- [x] 8. `feat(core): add dom renderer with keyed patching` – mount/patch/unmount, tests in happy-dom (the `@vitest-environment` directive per file).
- [x] 9. `feat(core): add linear and band scales` – `nice()`, ticks, tests, `point()`, `extent()`; results verified against d3.
- [x] 10. `feat(core): add number and date formatting via Intl` – cached `Intl` instances, label precision from the tick step, `-0` → `0`.
- [x] 11. `feat(core): add path generators (line, area, curves)` – linear/monotoneX/step, number rounding, gaps in the data, stacked areas; consistent with d3-shape.
- [x] 12. `feat(core): add layout and axis/grid components` – text width estimated without a DOM (average error ~2% vs measuring in the browser), label thinning, classes `.tc-axis*`, `.tc-tick*`, `.tc-grid*`.
- [x] 13. `feat(core): add Chart class` – config, shared ResizeObserver + rAF scheduler, `update`/`destroy`, pure `buildChart()` + `chartToString()` for SSR, option types inferred from the chart type.
- [x] 14. `feat(core): add base stylesheet with css variables` – palette, dark mode, reduced motion; 8 colors validated for CVD (light and dark), axis text WCAG AA, export `@tabler/charts/style.css`. Note: 3 light colors have < 3:1 on a white background → the tooltip (20) and the data table (23) are required.
- [x] 15. `feat(core): add line chart` (+ demo; label thinning keeps the last label) – a shared cartesian layout in `charts/cartesian.ts` (Y domain, margins, clip), entry `@tabler/charts/line`; `Chart` + `line` ≈ 7 kB gzip.
- [x] 16. `feat(core): add area chart` (+ demo) – gradient through one shared mask (color from the CSS of the series, strength from `--tc-area-gradient-*`), areas always below the lines, entry `@tabler/charts/area`.
- [x] 17. `feat(core): add bar chart (grouped)` (+ demo) – bars ≤ 24 px, a 2 px gap, only the data end rounded (`barPath()`), negative values downwards (`.tc-bar-negative`), entry `@tabler/charts/bar`.
- [x] 18. `docs: add playground app` – Vite, a page with line/area/bar, a light/dark switch. **Done earlier (after step 14)**: the playground is at https://tabler-charts.vercel.app and imports the library from source; from now on every step with a new chart type / feature adds its own demo.

### M2 – Interactions and a11y
- [x] 19. `feat(core): add event delegation and nearest-point hit testing` – `ctx.onHitTest()` (layout worked out once), `categoryHitTester()`, `hover`/`click` events, `chart.hitTest()`, hover refreshed after a data change, touch.
- [x] 20. `feat(core): add tooltip and crosshair` (+ demos) – hover layers (crosshair / category band / active points) in the SVG tree with the chart type's content cached, an HTML tooltip (`.tc-tooltip`, `format`, `footer`), positioning that flips at the edge, `tooltip` / `crosshair` options.
- [x] 21. `feat(core): add legend with series toggle` – an HTML legend (buttons with `aria-pressed`), automatic from 2 series up, `ChartType.legend()` (ready for pie slices), hidden series keep their color slot, `toggleSeries()`, the `legend-toggle` event, `Series.hidden`.
- [x] 22. `feat(core): animate data updates via css transitions` – `d`/`cx`/`cy`/`transform` transitions on the same nodes, entrances (line reveal, bars growing from the baseline, fade), no animation on resize, `animate: false`, everything through `--tc-duration`. Safari: `d` does not animate (it jumps).
- [x] 23. `feat(core): add accessibility (title/desc, keyboard nav, data table)` – a hidden (or visible) data table, navigation with arrows / Home / End / Esc with the tooltip, `aria-live` messages, focus on the SVG; SSR fix: empty HTML elements are closed explicitly.

- [x] 24a. `refactor(core): move tooltip, legend, table and keyboard into plugins` – `ChartPlugin` (hooks: beforeRender / layers / svgAttrs / afterRender / reservedHeight / destroy), plugins `highlight`, `tooltip`, `legend`, `dataTable`, `keyboard`; `@tabler/charts` = `Chart` with the default plugins, `@tabler/charts/core` = the bare `Chart`. Size: core + line 9.2 kB gzip, default Chart + line 11.3 kB (~2 kB saved; further optimization in M5).

### M3 – More types
- [x] 24. `feat(core): add stacked and horizontal bars` (+ demos) – `stackSeries()` (positive up, negative down, `'percent'` mode), `stacked` for `bar` and `line`/`area`, `orientation: 'horizontal'` for `bar`; 3 commits: stacked bars, stacked areas, horizontal bars.
- [x] 25. `feat(core): add arc generator and pie/donut chart` (+ demo) – `arcPath()` consistent with d3-shape (60k cases), a 2 px gap of constant width, `pie` / `donut` with the total in the middle, slices in the legend / table / keyboard, a tooltip with the share, a halo on hover (`Hit.mark`), entry `@tabler/charts/pie`.
- [x] 26. `feat(core): add scatter chart` (+ demo) – two number axes (`domainOf()`), bubbles proportional by area (`size`), the nearest point in 2D (binary search by x), a halo on hover, keyboard over the points, a table of points, entry `@tabler/charts/scatter`.
- [x] 27. `feat(core): add sparkline` (+ demo with tiles) – line/area/bar variants, no axes/legend/table, a fitted range for lines, a dot on the last value, min/max markers, tooltip, entry `@tabler/charts/sparkline`.
- [x] 28. `feat(core): add time and log scales` (+ demo) – `time()` with calendar ticks (seconds…years, local / UTC, the larger unit at a boundary), `log()`; `x: { type: 'time' }` for line/area (true distances, binary search of the nearest point), `y: { scale: 'log' }` for all value axes; 2 commits.
- [x] 29. `perf(core): add LTTB decimation module` (+ demo with 50k points) – `lttb()` / `lttbIndices()` that keep gaps and align to stack baselines, the `decimate: N` option in line/area, entry `@tabler/charts/decimate`; also a limit of 1000 rows in the data table, `extent()` instead of spread, a faster `thinTicks`. 50k points: 22 ms (decimated) / 58 ms.

### M4 – Adapters
- [x] 30. `feat(elements): add <tabler-chart> web component` (light DOM, attributes, events) – the `@tabler/charts-elements` package: `defineChartElement()` (registration on demand, no import side effects; all types and built-in plugins) and `@tabler/charts-elements/core` with chosen types and plugins; data from `<script type="application/json">` or the `data` property, the type and shared options in attributes, the rest in `options` (JSON attribute / property), events `tc-hover` / `tc-click` / `tc-legend-toggle` / `tc-render`, changes of the script observed (frameworks), `display: block` with zero specificity, a demo in the playground.
- [x] 31. `feat(elements): add shadow dom mode and cdn iife build` – `@tabler/charts-elements/shadow` (a separate entry, so light mode does not pay for it): a shadow root with a shared stylesheet through `adoptedStyleSheets` (fallback `<style>`), tokens rewritten from `:root` to `:host` at build time, `data-theme` on the element, parts `::part(root | chart | legend | tooltip | table)`, reuse of a declarative shadow root; `dist/tabler-charts.min.js` (IIFE, the global `TablerCharts`, `unpkg` / `jsdelivr` fields) registers the element and injects the styles (`data-no-styles` turns that off), 29 kB gzip including the CSS.
- [x] 32. `feat(react): add react components and useChart hook` + SSR – the `@tabler/charts-react` package: `<LineChart>`, `<BarChart>`, … (one per type, pure calls, so unused types disappear in tree-shaking), `<TablerChart type={…}>`, `useChart(config)` for your own element; props = config (compared key by key), `onHover` / `onClick` / `onLegendToggle` / `onRender` (always the latest), ref = the `Chart` instance, `className` / `style` of the container; SSR through `chartToString` with ids from `useId()` (hydration without warnings, the browser takes over the SVG in place), `'use client'` in the build, React 18/19; a demo in the playground.
- [x] 33. `feat(vue): add vue components` + SSR – the `@tabler/charts-vue` package (Vue 3.5+, render functions, no SFC): `<LineChart>`, `<BarChart>`, … and `<TablerChart :type>`, options as attributes (kebab-case → camelCase, compared key by key), `data` watched deeply (in-place mutations update the chart too), emits `hover` / `click` / `legend-toggle` / `render`, `expose({ chart })`, `class` / `style` on the container, `useChart(el, config)`; SSR (Nuxt too) through `chartToString` with ids from `useId()`, hydration without warnings; a demo in the playground.
- [x] 34. `feat(bootstrap): add bootstrap css/scss mapping and data-api` – the `@tabler/charts-bootstrap` package, 2 commits: (1) `scss/_charts.scss` + `dist/bootstrap.css` (0.47 kB gzip) map the tokens to Bootstrap 5.3 variables (font, colors, borders, radius, shadow, series 1 = `--bs-primary`), declared on `:root` and every `[data-bs-theme]`, with fallbacks; series 2–8 stay from the validated palette (Bootstrap's yellow/pink fail the CVD tests); everything as `!default` in SCSS. (2) the data API: `init()`, `observe()`, `getChart()`, `dispose()`; `data-tc-chart` + `data-tc-*` as options, data from `data-tc-src` (fetch, `aria-busy`), inline JSON or `data-tc-data`, `tc-*` and `tc-error` events (a faulty declaration does not stop the rest); `dist/tabler-charts-bootstrap.min.js` injects the styles and initializes itself (`data-observe`, `data-no-styles`); a demo on real Bootstrap in an iframe.
- [x] 35. `feat(bootstrap): add tabler preset` – `scss/_tabler.scss` (`@forward` of the mapping with configuration, works with `@use … with` and with `@import`) + `dist/tabler.css`: `--tblr-*` variables next to the `data-bs-theme` attribute (new `$tc-theme-attribute` / `$tc-theme-scopes`), scopes for `data-bs-theme-primary` / `-base` / `-font` / `-radius` too, the card background `--tblr-bg-surface`, the gray `--tblr-secondary`; Tabler's primary passes validation with the palette in both modes; a demo on the real `@tabler/core` in an iframe.
- [x] 36. `docs: add ssr examples (next, nuxt, astro)` – `examples/` in the workspace: Next 16 (App Router, charts in a Server Component, a Client Component with `onHover`), Nuxt 4 (hydration, `@hover`, reactive data changed in place), Astro 7 (`chartToString()` as static SVG without JS and a `<tabler-chart>` island around the SVG from the server); built in CI (`pnpm examples:build`); checked: SVG in the server's raw HTML, hydration without warnings, no duplicates, interactions.

### M6 – Types from Tabler
Types used in the cards and dashboards of tabler/tabler (not on the ApexCharts demo pages), by number of uses.
- [x] 41. `feat(core): add gauge chart` (+ demo, 3 gallery tiles) – `gauge` (radial bar): the value as an arc on a track, the share and the name in the middle (`center`), `max`, `startAngle` / `angle` (full ring, 270° dial, half circle), thickness / gap / rounding, several concentric rings with a legend and a table, a tooltip with the share, smooth `d` transitions (`arcPathStable`), entry `@tabler/charts/gauge`.
- [x] 42. `feat(core): dash and width per series` – `series[].dash` (px or a full `stroke-dasharray`) and `series[].width` as `--tc-series-dash` / `--tc-series-width` on the series group (`y.max` was already there); the "This week vs. last" tile in the gallery.
- [x] 43. `feat(core): mixed series in bar charts` – `series[].type: 'bar' | 'line' | 'area'` in a `bar` chart: lines through the middles of the bands above the bars, outside the stack (but in the axis domain), in the tooltip / legend / table like any series, `curve`; the "Spend and leads" and "Mentions" tiles in the gallery.
- [x] 44. `feat(core): tristate sparkline` – `variant: 'tristate'`: only the sign counts (a win up, a loss down in `--tc-negative-color`, a draw as a dash on the center line); tiles in the sparkline demo and the gallery.
- [x] 45. `feat(core): add heatmap chart` (+ demo, gallery tiles) – rows = series, columns = labels (the same data as line/bar), one hue from the empty shade to the full color (`color-mix`, `--tc-heat-color` / `--tc-heat-empty`), `min` / `max`, cell gap and rounding, empty cells for `null`, a ring on hover, a tooltip with the whole column and the active row, 2D keyboard, a table, entry `@tabler/charts/heatmap`.
- [x] 46. `feat(core): add candlestick chart` (+ demo, gallery tile) – `candlestick` (OHLC): a low–high wick and an open–close body, green for a rise (`--tc-up-color`), red for a fall (`--tc-negative-color`), shared axes / grid / date format (`x.type: 'time'`), an Open/High/Low/Close tooltip in the color of the candle, a table, entry `@tabler/charts/candlestick`.

### Further features
- [x] 47. `feat(core): add annotations` – `annotations` in line / area / bar (horizontal too) / candlestick: a line at a value (`y: 99.9`), a band of values (`y: [40, 60]`), a line at a category or at a date on the time axis (`x: 'Jun'`), a band of categories (`x: [a, b]`); a label (`label`, `position`), color (`--tc-annotation-color`), class; bands below the series, lines and labels above them (below the axes); annotation values join the axis domain, annotations outside a fixed range are left out; a switch in the line demo and 2 gallery tiles.
- [x] 53. `feat(core): add radar chart` (+ demo, 2 gallery tiles) – `radar`: a spoke per label, a polygon per series (the same data as line/bar), fill (`fill`), dots (`points`), rings as polygons or circles (`grid`), a radial axis `r` (`min` / `max` / `ticks` / `format` / `show`); the radius fits the spoke labels (with a minimum, labels that are too long are cut with an ellipsis); paths of constant structure (gaps at the center), so data changes smoothly; a series grows from the center; hover by the nearest spoke with a line along it (`Hit.guide`), tooltip, keyboard, table; entry `@tabler/charts/radar`.
- [x] 54. `feat: add radar to the adapters` – `RadarChart` in React / Vue, type `radar` in `<tabler-chart>` and the Bootstrap data API (and in the CDN builds).
- [x] 55. `feat(core): export charts as svg and images` – `@tabler/charts/export` (also in `@tabler/charts`): `exportSVG()` – a standalone SVG with the computed styles written in (the CSS theme and the `--tc-*` variables travel with the file), CSS transforms as `transform` attributes, without hover layers and hidden elements, with the legend laid out as on the page (`legend: false` leaves it out), the `--tc-surface` background (`background`), `<title>`; running animations are finished first. `exportImage()` – PNG / JPEG / WebP through a canvas at `scale` (2× by default). `downloadChart()` – a file named after the chart's title. An "Export" demo with a preview, an e2e test (the downloaded SVG rendered on an empty page, the size of the PNG).
- [x] 56. `perf(core)`: update performance – the legend measured only with `height: 'container'` (a forced layout on every render), the hidden table updated in idle time (`idle.ts`) and not on resize, the font size not read in `setData`, no transitions above 1000 elements (unless `animate: true`), scatter as one path per series (9000 points: update 71 → 28 ms), `[data-resizing]` through `--tc-duration` instead of the `*` selector. CSS selectors are <3% of the style recalculation time – the rest stays.
- [x] 57. `perf(core)`: slimming down `chart.ts` / `cartesian.ts` – the time axis in the `time` module, tooltip anchoring in the tooltip module (`hitAnchor`, `chart.pointer`), a simpler accessible name, pointer listening as the `pointer()` plugin (turned on by `highlight()` and `tooltip()`). `core + line` 10.99 → 10.52 kB.
- [x] 58. Edge cases – the `cases.html` page in the playground (81 cards: real-life data, empty and degenerate data, extreme numbers, labels, time axes, sizes, combinations of options) and the `cases.spec.ts` test (errors, NaN, text outside the chart, overlapping labels, the tooltip in the card). Found and fixed: the tooltip and the legend with long names, overlapping value axis labels on low charts, three significant digits in the tooltips of compact axes (`formatDetail`), the width of CJK characters and emoji, annotation labels on the lines of other annotations, axis labels at the edge.
- [x] 59. Firefox and WebKit – edge cases, axe and export in three engines (in CI too). Found and fixed: shadow mode did not see an ancestor's dark theme outside Chromium (`:host-context` → `data-tc-theme`), Safari does not animate `d` in CSS (`@tabler/charts/morph`: path interpolation in JS only where `CSS.supports('d')` is false).
- [x] 60. Hostile page CSS and unusual containers – `environments.html` (20 cases, each on its own page `environment.html?case=`): Tailwind preflight, Bootstrap's reboot, `* { transition }`, rules on `svg` and `text`, `letter-spacing`, `line-height`, RTL, a large root font; hidden at the start, `<details>`, flex, grid, `transform: scale`, `zoom`, padding and border, a scrolled container, `overflow: hidden`, a table cell, `<span>`. A test in three engines: size, the chart inside the container, the page not widened, labels inside and apart, the tooltip of the right bar at the pointer. It found: a page's `text { font-size }` rule changed the chart's labels (they no longer matched the measurement) → `.tc-chart :where(text) { font: inherit }`; inherited `letter-spacing` / `word-spacing` / `text-transform` pushed the axis labels out of the chart (Firefox on Linux) → reset on `.tc-chart`; a third navigation link widened the playground on a phone → the header wraps.
- [x] 61. Strict CSP (`style-src 'self'`, without `'unsafe-inline'`) – a test in three engines with a real header: no violations and every `style` applied. It found: the patcher set styles through `setAttribute` (blocked: series colors, pie and gauge offsets, grid, ticks, heatmap, legend) → `style.cssText` (CSSOM, allowed); hydration did not set the blocked styles from the SSR markup → it sets them again; `<tabler-chart>` injected a `<style>` → a constructed stylesheet; the CDN scripts pass the `nonce` of their `<script>` to the injected styles. Markup from the server (SSR, the React and Vue adapters) still causes reports while parsing – described in the README, with `style-src-attr 'unsafe-inline'` as the way out.
- [x] 62. Bad input data – a fuzzer (`bad-data.test.ts`): junk in every place of the data of every type (`null`, strings, `NaN`, `Infinity`, ±1e308, 5e-324, objects, dates), a wrong structure, junk in axis bounds and annotations; SSR and DOM with an update and hover, checks for exceptions and for `NaN`/`Infinity`/`undefined` in attributes and text. It found dozens of kinds of errors (exceptions on a wrong structure, `NaN` in paths and styles, `Invalid time value`, `Invalid array length`) → `ChartType.clean`: every type cleans its options on the way in (constructor, `update()`, `chartToString`), annotations are cleaned at render; numbers outside ±1e300 are gaps, below 1e-300 zero; `toMs` through `Date` (timestamps outside the range of dates are not dates); an exception in one task of the frame queue does not stop other charts (it is reported separately). Cost: ~0.15–0.2 kB gzip per type, budgets raised. Along the way: happy-dom holds the memory of destroyed charts with a legend or a table (~0.5 MB each); measured in Chromium – no leak.
- [x] 63. Transitions between extreme states – `transitions.test.ts`: updates between the states of every type (empty, one point, zeros, negatives, hundreds of points, 9 series, everything hidden, a shifted window, stacked / percent / horizontal, a change of type; 3000+ pairs) must give the same DOM as a fresh chart, and paths that stay must keep the same commands (otherwise CSS does not morph, it jumps). `transitions.spec.ts` (Chromium, Firefox; the `sandbox.html` page): all animations stopped halfway – an element that stays lies between the start and the end, a new one inside the chart, nothing computes to `NaN`. It found: plain ↔ stacked area jumped (a flat bottom drawn as a line, the stacked one as a curve) → the bottom uses the same curve; vertical ↔ horizontal bars jumped (`V`/`H` in a different order) → both directions as `M L A L A L Z`; candles did not animate (the body was a `rect` without transitions) → a path with a transition of `d` and color.
- [x] 64. Leaks and life cycle – `lifecycle.spec.ts` on `sandbox.html` (now with the adapters too). Leaks (Chromium, CDP counters after GC): `Chart` of every type, `<tabler-chart>` in light and shadow DOM, the data API, React, Vue and a container removed without `destroy()` – after 200 cycles of mounting, updates, hover, legend and keyboard, nodes and listeners are unchanged and the heap settles at a few hundred KB (`LEAK_LONG=1` – the trend after 2000 cycles). Life cycle (3 engines): a clean container after `destroy()`, calls after `destroy()`, a second chart on the same element, an element moved and added back, React StrictMode, unmounting right after render, Vue KeepAlive, the data API twice, `destroy()` in a handler, data before the element is added, a chart built before its container is added. It found: a second `Chart` on the same element did not destroy the first (both drew into one svg and answered hover) → one chart per element; a container removed without `destroy()` stayed in memory forever (~95 nodes and 20 KB per chart; the shared `ResizeObserver` held it) → detached elements are no longer observed, `resize()` observes them again, and the Vue adapter does so in `onActivated`. Along the way: happy-dom holds the memory of charts with a legend or a table, Chromium does not.
- [x] 65. `feat(core): add pattern fills` – patterns for color-blind readers, grayscale print and forced colors (`@tabler/charts/patterns`, registered in `@tabler/charts`). The `patterns` option: `true` always, `'auto'` (default) only in forced colors, `false` never; the `patterns` attribute in `<tabler-chart>`, `data-tc-patterns` in the data API. Every legend entry gets an 8×8 `<pattern>` (the series color + lines or dots in `--tc-pattern-color`, the background color by default; 8 shapes: diagonal, dots, reverse diagonal, horizontal, diagonal grid, vertical, grid, dashes; series 9+ share one), the svg root gets the variables `--tc-pattern-N: url(#…)`, and the slots in CSS map them to `--tc-series-pattern`. Filled: bars, areas (opacity at least 0.4), slices, gauge, radar, bubbles; lines get the dashes of their slot. Legend and tooltip markers in the same shapes in CSS (gradients – no extra svg in the legend). Forced colors: Canvas + CanvasText, an outline. Export keeps the patterns and the legend. `normalizeStyle` lets local `url(#id)` through (they load nothing). The "Pattern fills" demo, `patterns.spec.ts` (3 engines, forced colors in Chromium).
- [x] 66. `perf(core)`: slimming back below 11 kB – `core + line` 11.08 → 10.93 kB gzip. Axis bounds (`min`, `max`, `ticks`) checked where they are read (`domainOf`, the log axis, `tickCount`) instead of copying the axis options on the way in (−63 B); `dash` guarded in `seriesAttrs`; shared digit checks in `format.ts`; character classes in `estimateTextWidth` as strings instead of a `Set`; small things in `chart.ts` and `stack.ts`. Attempts that gzip punished (a shorter `normalizeClass`, a merged `UNSAFE` expression) were reverted. Along the way the bad data fuzzer found a log axis with `min: "Infinity"` → `finite()` there too. Budgets tightened to the current sizes.
- [x] 67. `feat(core): add value labels` – `valueLabels: true` (`@tabler/charts/value-labels`, registered in `@tabler/charts`; the `value-labels` attribute in `<tabler-chart>`, `data-tc-value-labels` in the data API) writes the values on the marks, worked out from the interaction of the type (one mechanism for all, it works in SSR too): bars at the end (too little room – inside; a wider label can move away from a taller neighbor), stacked segments and heatmap cells in the middle, slices their share, lines and scatter above the last point (`points: 'all'` – every one), `format` overrides the axis format. A label that does not fit in its mark or in the chart, or would cover another label or mark, is left out – nothing overlaps. Text in the text color with a background outline (readable on every mark, both themes, forced colors), it moves with the data. `HitItem.box` (the rectangle of the mark) from the anchors of bars and cells. Core cost ~30 B (`core-line` 10.99 kB), the module ~0.9 kB. Tests: the position for every type, 120 random charts without overlaps, the bad data fuzzer with `valueLabels`; the "Value labels" demo.
- [x] 68. `feat(core): add synced hover` – the `sync: 'group'` option (the `sync()` plugin, in the default `Chart`; the `sync` attribute in `<tabler-chart>`, `data-tc-sync` in the data API): charts of the same group highlight the category under the pointer in each of them, with the crosshair and the tooltip, and clear together. Categories are matched by label (an index of labels cached per render), a chart without the label clears; only the pointer leads (the keyboard stays in its own chart, a highlight passed on goes no further). Groups hold charts through `WeakRef` – a forgotten chart is released (the `forgotten` scenario in the leak test with `sync`, 22 thousand nodes without `WeakRef`). Unit tests, `sync.spec.ts` in 3 engines (a real mouse on the "Synced hover" demo). Cost ~0.27 kB in the packages with the default plugins, the core unchanged. Along the way: Firefox and WebKit run all tests except the pixel ones (`testIgnore` instead of a growing list).
- [x] 69. `docs: add usage examples to the demos` – a collapsible "Usage" block under every demo with an example and a copy button. The examples are real files (`apps/docs/src/examples/<id>.ts` / `.html`), loaded as text (`import.meta.glob`, `?raw`) and checked by TypeScript together with the app – an example with an option that does not exist fails `pnpm check`.
- [x] 70. `feat(core): add point shapes` – `shapes: true` (on by default together with `patterns: true`; `@tabler/charts/point-shapes`, in `@tabler/charts`; the `shapes` attribute in `<tabler-chart>`): the points of line, radar and scatter and the active hover points take the shape of their slot (circle, square, triangle, diamond, downward triangle, plus, cross, star; series 9+ a circle), legend and tooltip markers the same shapes in CSS (`clip-path`, a solid shape instead of a pattern). Shapes with constant commands – they morph with the data. The core pays for one general step, `features.post` (`addPost`), in which the shapes replace the circles of the points and the value labels add their layer – `core-line` 10.98 kB, less than the label code alone before. Behavior change: without the module on the core, `valueLabels` and `shapes` do nothing (instead of an error). With `'auto'` in forced colors there are no shapes (CSS cannot switch geometry), dashes tell the lines apart there.
- [x] 71. `feat(core): let tooltips leave a container that does not clip` – the tooltip fits within the nearest ancestor that clips its content (`overflow` other than `visible`, across shadow DOM boundaries too), and without one within the window – in narrow tiles it appears naturally on the right instead of jumping to the left. The position is worked out in the container's pixels also under an ancestor's `zoom` and `transform: scale`. Tests: `cases.spec` – the tooltip in the window, card overflow measured without the tooltip; `environments.spec` – the tooltip never cut off by a clipping ancestor.
- [x] 73. `feat(core): add a download menu` – the `download` option (`true` = PNG and SVG, a list of formats, or an object with `filename`, `background`, `legend`, `scale`, `label`): the `download()` plugin (in the default `Chart`) draws a `.tc-download` button with a menu in the top right corner of the container (`role="menu"`, arrows, Escape, closes on a click outside), and `downloadChart()` saves the file through the feature registry (`features.export`): only `import '@tabler/charts/export'` registers it (with the default `Chart` too; `index` re-exports the functions from the side-effect-free `export-chart.ts`), so charts without a menu do not carry ~2.5 kB of export code; the CDN builds have it built in. The `download` attribute in `<tabler-chart>` (`::part(download)` too), `data-tc-download` in Bootstrap; the "Export" demo has the menu, an e2e test downloads a file through it.
- [x] 74. `feat(core): add event markers` – a chart in the style of "visibility since the first action": a point annotation with `stem: true` gets a line from the point to the category axis, and with `badge: true` a label in a pill (background, border, a status dot in `--tc-annotation-color`) above the point; each of them draws the point as a ring (`.tc-annotation-marker`). The line and the ring are in `--tc-annotation-line-color` (the annotation color by default), so they can follow the series while the status dot stays green. Pills avoid other labels, points and lines. `valueLabels: { badge: true }` – the value in a pill in the series color (for example the current value at the end of a line), it moves with the data like ordinary labels. Forced colors: Canvas + CanvasText. The "Event markers" demo, a "Usage" example. Cost ~0.4 kB gzip in the default `Chart`, CSS ~0.1 kB; budgets raised.
- [x] 75. `feat(core): style radar series one by one` – a radar series gets its own `fill` and `points` (they override the chart's options; anything that is not a boolean changes nothing), the radar legend shows a short line in the style of the series (dashed with `dash`, with a dot when it has points), and `--tc-radar-ring-fill` shades the rings of the grid (they overlap, so the center is the darkest). Forced colors: the legend line CanvasText, rings without fill. The `radar-positioning` screenshot page.
- [x] 76. `feat(core): add bullet chart` – type `bullet`: the value as a bar on a `0…max` track (100 by default) and a target line (`target`) that reaches 4 px past the bar. `data`: a number, `{ name, value, target, max }` or a list of such bars one under another (the legend toggles them). Options `max`, `thickness` (8), `gap` (12), `radius` (half the thickness), `targetName` (`'Target'`, in the tooltip and the table), `format`, `padding`; without `height`/`aspectRatio` the chart is as tall as its bars. Tooltip: the value and the target, an outline around the track. RTL: the bar grows from the right. CSS `--tc-bullet-track-color`, `--tc-bullet-target-color`; forced colors. Entry `@tabler/charts/bullet`, `BulletChart` in React and Vue, type `bullet` in `<tabler-chart>` and the data API. The "Bullet chart" demo, the `dashboard-positioning` screenshot page (the whole Positioning panel: radar, a donut with a small table, a table with bars).
- [x] 77. `feat(core): add trend lines` – `trend` on a series (`@tabler/charts/trend`, registered in `@tabler/charts`): `'linear'` (least squares regression), `'movingAverage'` (trailing, `window` 7 by default, from the first full window), `'average'`, `'median'`, an object with options (`name`, `color`, `dash`, `width`, `class`) or a list. Line, area and bar (horizontal too); in scatter `'linear'` through the points of the series. Worked out in `windowed()` from the whole series, before `view` cuts it and independently of decimation (the series carries the result under the `TRENDS` symbol); on a time axis x is the timestamp, on a log axis the line is sampled at every category. It does not extend the axis, hides with its series and has no legend entry of its own; a stacked series gets no trend. A named trend has a row in the tooltip (`Hit.trends`) and a column in the data table and the CSV, with one decimal place more than the data of the series. Over bars and scatter points a casing in the background color lies under the line (`.tc-trend-casing`). Exported `linearRegression`, `movingAverage`, `average`, `median`. Out of scope: nonlinear regression, EMA, Bollinger bands, extending into the future, labels on the line, sparkline / candlestick / radar.
- [x] 78. `feat(core): add waterfall chart` – type `waterfall`: steps `[{ name, value, total? }]`, each bar starts where the one before ended (up `--tc-up-color`, down `--tc-negative-color`), a `total` step is a bar from zero (`--tc-waterfall-total-color`) set to its `value` or showing the running total. Connectors between the bars (`connectors`), `radius`, `maxBarWidth`, `changeName`/`totalName`; the tooltip reads the change with its sign and the running total, value labels write one number per bar. Axes, annotations and table from the shared cartesian layout; `WaterfallChart` in React and Vue.
- [x] 79. `feat(core): add boxplot chart` – type `boxplot`: the spread of values in groups. `data`: `[{ name, values }]` (the chart works out the quartiles, Tukey whiskers of 1.5 box heights and the outliers; `whiskers: 'minmax'` draws the whiskers to the extreme values) or the five numbers ready `{ min, q1, median, q3, max, outliers? }`. A box from Q1 to Q3 with a median line, whiskers with caps, dots for outliers, one color `--tc-boxplot-color`. The tooltip and the table read the five numbers (`names` to translate them); a box gets no value labels. Axes and annotations from the shared cartesian layout; `BoxplotChart` in React and Vue.
- [x] 80. `feat(core): add radial bar chart` – type `radialBar` (`radial-bar` in markup): bars bent around a center, one inside the other, from the outside in, all on a shared `0…max` scale (by default a round number above the largest value; `gauge` stays for each ring's share of its maximum). Options `max`, `startAngle` (0), `angle` (270), `thickness` (by default the bars fill the outer 70% of the radius, 16 px at most), `gap` (4), `cornerRadius`, `format`, `padding`; `ticks` – the values of the scale around the bars; `labels` – names where the bars start, in the part of the circle the scale leaves open. Without names (`labels: false`, a sideways start or less than 1/8 of the circle open) the legend names and toggles the bars. Fitting the ring to the area is shared with gauge (`fit-ring.ts`). Entry `@tabler/charts/radial-bar`, `RadialBarChart` in React and Vue. The "Radial bar" demo.
- [x] 81. `feat(core): add histogram chart` – type `histogram`: `data` is raw values (the chart sorts them into bins) or counted bins `[{ from, to, value }]`. `bins`: an approximate number of bins (edges on round numbers; Sturges' rule by default) or the edges themselves (values outside them drop out); the highest value belongs to the last bin. One bar per bin (`--tc-histogram-color`), `gap` (1 px), `radius`, `name` (`'Count'`), `format` of the edges (`10–20`). Axes, tooltip, value labels, annotations and table from the shared cartesian layout (a category axis with ranges); `HistogramChart` in React and Vue. `orientation: 'horizontal'` lays the bins along the y axis (the lowest at the bottom). Two groups `[{ name, values, color? }]` share the bins and stand back to back around a common axis on one scale (the first towards the start, the second towards the end; the value axis shows absolute values), in the series colors and with a legend that toggles them: horizontally it is a population pyramid. Out of scope: density for unequal bins, a cumulative histogram, more than two groups.
- [x] 82. `feat(core): add waffle chart` – type `waffle`: parts of a whole as cells of a grid, 100 by default (10 × 10), one per percent, filled row by row from the bottom in data order (from the right in RTL). Rounding by the largest remainder method, so the grid is always full (1/1/1 → 34/33/33); a part below half a percent may get no cell, it stays in the legend and the table. A `total` above the sum leaves empty cells, `unit` – how much one cell counts (as many rows as needed; larger `rows` leaves room, so two charts can have cells of the same size), `columns`, `rows`, `gap` (3), `radius` (2), `format`, `maxSlices`/`othersLabel`. The highlight is one outline of the whole part; no value labels. Entry `@tabler/charts/waffle`, `WaffleChart` in React and Vue. The "Waffle" demo.

### Quality
- [x] 48. `test(core): check node identity in the DOM fuzzer` – invariants: hover / leave / a key press do not change the nodes or attributes of the content, toggling a series does not recreate others, an update does not mount the svg anew; `FUZZ_ITERATIONS` / `FUZZ_STEPS` / `FUZZ_SEED`. It found a bug: svg layers without keys (an annotation band before the series list recreated all series) → `fix(core): key the chart layers`.
- [x] 49. `test: add an axe accessibility audit` – axe-core (WCAG 2.2 AA) on the whole playground in both themes and in interactive states (tooltip, visible table, focus, hidden series), in the Visual workflow. It found: no accessible name for a chart without `title` → a default name from the type and the series; a chart in shadow DOM ignored an ancestor's dark theme → `:host-context` (Chromium).
- [x] 50. `test: add phone-width visual tests` – the whole gallery at 375 px (a Chromium profile with touch) and the tooltip after a tap. They found: the outermost labels of a band axis and of the last heatmap column outside the chart, annotation labels outside the chart and overlapping, bubbles covering the axes → `fix(core): fit labels and bubbles into narrow charts`.
- [x] 51. `test(core): check that SSR and DOM rendering agree` – random configs of every type rendered both ways must give the same result (after normalizing the notation); 4800 configs agree. Along the way: empty hover layers are no longer rendered.
- [x] 52. `perf(core)`: slimming below 11 kB – `core + line` 11.28 → 10.85 kB gzip. Moved to optional features: date labels (`dates`, registered by `/time` and `/candlestick`), the domain and ticks of the log axis (`log`) and node-by-node hydration (`@tabler/charts/hydrate`; without it the server's svg is replaced). `@tabler/charts` and the adapters register everything, so the full packages grew by ~0.1 kB of registration. Budgets tightened. Micro-changes (shorter names, `AbortController`) bring nothing: gzip squeezes repetition anyway.

### M5 – Release
- [x] 37. `test: add playwright visual regression tests` – Playwright (Chromium) on the built playground (`vite preview`): every gallery tile in light and dark mode, every demo (seeded random data, a frozen clock), interaction states (tooltip and crosshair, bar band, slice halo, keyboard focus, hidden series); Linux baselines from the Playwright image in CI (`.github/workflows/visual.yml`), local baselines of other platforms outside the repo; 2 commits: tests + workflow, then the baselines.
- [x] 38. `chore: add size budget check` – `pnpm size`: `scripts/bundles.mjs` builds typical imports (rolldown, tree-shaking, minification) into `.size/`, and `scripts/check-size.mjs` checks them offline against the budgets in `bundlewatch.config.cjs` (Bundlewatch format and units, 1 KB = 1024 B, gzip 9). We do not run Bundlewatch itself, because it always sends the results out. **Done earlier**, in the optimization phase after M3.
- [ ] 39. `docs: write documentation site`. **At the very end** (decision of 2026-10-01): after all other steps, when the API settles.
- [ ] 40. `chore: add changesets and release 0.1.0`. **On hold** (decision of 2026-10-01): no release for now – no changesets, version bumps, `npm publish` or tags; the packages stay at `0.0.0`.

## Verification
- `pnpm test` – unit tests of scales and paths, and SVG snapshots.
- `pnpm dev` in `apps/docs` – a manual review of all chart types in light/dark,
  window resize, hover/tooltip, legend toggle.
- SSR test: a Node script that renders a chart to a string without a DOM.
- `pnpm size` – gzip budgets of typical imports, the CSS and the CDN files (offline).
