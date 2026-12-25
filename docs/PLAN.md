# Plan: nowoczesna biblioteka chartów SVG — `@tabler/charts`

## Kontekst
Cel: lekka biblioteka do wykresów, bez zależności runtime, renderująca czyste SVG,
w pełni stylowalna przez CSS, z oficjalnymi adapterami dla React, Vue, Bootstrap
oraz Web Component (`<tabler-chart>`, pokrywa Svelte/Angular/Astro/czysty HTML).
Repo: `~/htdocs/tabler-charts`, pakiety w scope `@tabler`.
Przewaga nad Chart.js / ApexCharts / Recharts: rozmiar (cel: core < 12 kB gzip),
SSR bez DOM, theming w 100% przez CSS custom properties, natywne wsparcie dark mode,
dostępność (a11y) i tree-shaking per typ wykresu.

## Zasady architektury
1. **Zero dependencji runtime.** Dev-deps (TypeScript, bundler, testy) są OK.
2. **Rdzeń jest czystą funkcją:** `options + data + size → drzewo VNode`.
   Brak dostępu do DOM w logice wykresu → działa w SSR, Node, workerach, testach.
3. **Dwa renderery tego samego drzewa:**
   - `renderToString(vnode)` – SSR / eksport statycznego SVG,
   - `mount/patch(el, vnode)` – mikro-reconciler z kluczami (reużywa węzłów,
     dzięki czemu przejścia CSS na atrybutach/`d` działają „za darmo”).
4. **Stylowanie przez CSS, nie przez opcje JS.** Każdy element dostaje
   semantyczne klasy (`.tc-series`, `.tc-series-0`, `.tc-bar`, `.tc-axis-x`,
   `.tc-grid`, `.tc-tooltip`…) i atrybuty `data-*`. Kolory/grubości/fonty/animacje
   to zmienne CSS (`--tc-color-1…n`, `--tc-grid-color`, `--tc-font`, `--tc-duration`).
   Opcje JS tylko dla danych i struktury.
5. **Tree-shaking:** każdy typ wykresu jako osobny eksport (`import { line } from '@tabler/charts/line'`),
   `sideEffects` tylko dla plików CSS, ESM-first (+ CJS i IIFE/UMD dla CDN i Bootstrapa).
6. **Responsywność:** `viewBox` + jeden współdzielony `ResizeObserver`, render w `requestAnimationFrame`
   (batching wielu aktualizacji w jedną klatkę).
7. **Dostępność:** `role="img"`, `<title>`/`<desc>`, opcjonalna ukryta tabela danych,
   nawigacja klawiaturą po punktach, `prefers-reduced-motion`.

## Struktura repo (pnpm workspace monorepo)
```
packages/
  core/        @tabler/charts    – silnik + typy wykresów + domyślny CSS
  react/       @tabler/charts-react     – komponenty + hook
  vue/         @tabler/charts-vue       – komponenty Vue 3
  bootstrap/   @tabler/charts-bootstrap – mapowanie zmiennych BS + data-API + SCSS
  elements/    @tabler/charts-elements  – Web Component <tabler-chart>
apps/
  docs/        playground / dokumentacja (Vite) – deploy na Vercel
```

### `packages/core/src`
- `vnode.ts` – `h(tag, attrs, children, key)`, typy.
- `render/string.ts` – serializacja do SVG string (escaping).
- `render/dom.ts` – mount + keyed patch (createElementNS, diff atrybutów, dzieci po kluczu).
- `scales/` – `linear`, `band`, `time`, `log`; `nice()` + generator ticków.
- `shapes/` – generatory ścieżek: `line`, `area`, krzywe (`linear`, `monotoneX`, `step`),
  `arc` (pie/donut), zaokrąglone prostokąty.
- `format.ts` – formatowanie liczb/dat przez `Intl` (zero kosztu, lokalizacja gratis).
- `layout.ts` – liczenie paddingów pod osie/legendę.
- `components/` – `axis`, `grid`, `legend`, `tooltip` (HTML overlay, pozycjonowany CSS),
  `crosshair`, `annotations`.
- `charts/` – `line`, `area`, `bar` (grouped/stacked/horizontal), `pie`/`donut`,
  `scatter`, `sparkline`; później: `radar`, `heatmap`, `gauge`, `combo`.
- `chart.ts` – klasa `Chart`: `new Chart(el, config)`, `.update(partial)`, `.setData()`,
  `.destroy()`, eventy (`on('hover' | 'click' | 'legend-toggle')`), interakcje
  (delegacja zdarzeń – jeden listener na SVG, hit-testing po najbliższym X/binarny search).
- `styles/charts.css` – bazowe style oparte o zmienne CSS, dark mode przez
  `prefers-color-scheme` i `[data-theme="dark"]`, animacje wejścia (`stroke-dashoffset`,
  `transform: scaleY` dla słupków), `@media (prefers-reduced-motion)`.

### Przykład API (docelowy)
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

## Adaptery
- **React (`@tabler/charts-react`):** `<LineChart data=… />`, `<BarChart />`… + `useChart()`.
  SSR: komponent renderuje wynik `renderToString` przez `dangerouslySetInnerHTML`
  na serwerze, na kliencie hydratuje instancję `Chart` (bez migotania). Obsługa
  React 18/19, `'use client'` tylko w części interaktywnej.
- **Vue (`@tabler/charts-vue`):** komponenty z `<script setup>`, reaktywne `props` → `chart.update()`
  przez `watch` (deep, z throttlingiem przez rAF), emity eventów, wsparcie Nuxt SSR.
- **Bootstrap (`@tabler/charts-bootstrap`):**
  - CSS mapujący `--tc-color-*` na `--bs-primary`, `--bs-success`…, font na `--bs-body-font-family`,
    dark mode przez `[data-bs-theme="dark"]`,
  - SCSS z mixinami/zmiennymi do buildów Bootstrapa,
  - data-API bez JS-a: `<div data-tc-chart="line" data-tc-src="/api/sales.json">`
    auto-inicjalizowane (MutationObserver opcjonalnie), build IIFE na CDN,
  - dodatkowo preset dla Tabler (`--tblr-*`, `[data-bs-theme]`).
- **Web Component (`@tabler/charts-elements`):** `<tabler-chart type="line">`
  - dane przez property (`el.data = {...}`), atrybut JSON (`data-json`) lub `<script type="application/json">` w środku,
  - **light DOM domyślnie** (globalny CSS i zmienne działają bez `::part`), opcjonalny tryb
    shadow DOM z `::part()` i wstrzykniętym arkuszem przez `adoptedStyleSheets`,
  - `observedAttributes` → `update()`, eventy jako `CustomEvent` (`tc-hover`, `tc-click`),
  - rejestracja leniwa (`customElements.define` tylko raz, bez side-effectów przy imporcie
    typów), SSR przez Declarative Shadow DOM / wstawienie `renderToString` do light DOM,
  - osobny build IIFE do `<script>` z CDN – „wklej i działa”.

## Wydajność
- Jeden `ResizeObserver` i jeden rAF-scheduler na wszystkie instancje.
- Keyed patch zamiast przebudowy SVG → brak GC churn, płynne przejścia.
- Dla dużych serii: decymacja LTTB (opcjonalny moduł) i binarne wyszukiwanie przy hoverze.
- Liczby w ścieżkach zaokrąglane do 2 miejsc → mniejszy DOM/string.
- Budżet rozmiaru pilnowany w CI (`size-limit` lub własny skrypt gzip).

## Tooling
- TypeScript 7 (strict, `isolatedDeclarations`), build: tsdown (ESM/CJS/IIFE + `.d.ts`), wspólne ustawienia w `tsdown.config.base.ts`.
- Lint + formatowanie: Biome (`pnpm lint`, `pnpm format`), `pnpm check` = lint + typecheck + testy.
- Testy: Vitest (skale, generatory ścieżek, snapshoty `renderToString`),
  Playwright do testów wizualnych i interakcji w `apps/docs`.
- Changesets do wersjonowania pakietów, GitHub Actions: lint, test, size, build.

## Etapy (roadmapa)
1. **M1 – Fundament:** monorepo, `vnode` + oba renderery, skale linear/band, osie, grid,
   wykresy `line`/`area`/`bar`, bazowy CSS ze zmiennymi, playground.
2. **M2 – Interakcje:** tooltip, crosshair, legenda z toggle serii, eventy, animacje
   aktualizacji danych, a11y (klawiatura, tabela danych).
3. **M3 – Więcej typów:** pie/donut, scatter, sparkline, stacked/horizontal bar, time scale.
4. **M4 – Adaptery:** Web Component (najpierw – najcieńsza warstwa, testuje API `Chart`),
   potem React, Vue, Bootstrap/Tabler (CSS + data-API) + przykłady SSR (Next, Nuxt, Astro).
5. **M5 – Dopracowanie:** docs, testy wizualne, budżet rozmiaru, publikacja 0.1.0 na npm (publikacja wstrzymana, zob. krok 40).
6. **Później:** radar, heatmap, gauge, combo, zoom/brush, eksport PNG, pluginy.

## Kroki i commity
Zasada: 1 krok = 1 commit (Conventional Commits), każdy commit zostawia repo w stanie
zielonym (`pnpm build && pnpm test` przechodzi). Koniec etapu = tag roboczy / krótkie podsumowanie.

### M0 – Szkielet repo
- [x] 1. `chore: init monorepo` – pnpm workspace, `.gitignore`, `.editorconfig`, LICENSE (MIT), README.
- [x] 1a. `chore: set up vercel deployment` – projekt `tabler-charts` (codecalm) na Vercelu, Root Directory `apps/docs`, placeholder strony; auto-deploy z GitHuba.
- [x] 2. `chore: add typescript and build tooling` – `tsconfig.base.json`, tsdown, skrypty `build`/`dev`.
- [x] 3. `chore: add vitest, lint and formatting` – Vitest, Biome, skrypt `check`.
- [x] 4. `chore(core): scaffold @tabler/charts package` – `package.json` z `exports`, `sideEffects` tylko dla CSS, pusty `index.ts` (eksport `VERSION`), test „smoke”, `lint:pkg` (publint + attw).
- [x] 5. `ci: add github actions workflow` – install, lint, typecheck, test, build, lint:pkg.

### M1 – Fundament renderowania
- [x] 6. `feat(core): add vnode and h() helper` + testy.
- [x] 7. `feat(core): add string renderer` – `renderToString`, escaping, testy snapshot.
- [x] 8. `feat(core): add dom renderer with keyed patching` – mount/patch/unmount, testy w happy-dom (dyrektywa `@vitest-environment` per plik).
- [x] 9. `feat(core): add linear and band scales` – `nice()`, ticki, testy, `point()`, `extent()`; wyniki zweryfikowane względem d3.
- [x] 10. `feat(core): add number and date formatting via Intl` – cache instancji `Intl`, precyzja etykiet z kroku podziałki, `-0` → `0`.
- [x] 11. `feat(core): add path generators (line, area, curves)` – linear/monotoneX/step, zaokrąglanie liczb, przerwy w danych, obszary skumulowane; zgodne z d3-shape.
- [x] 12. `feat(core): add layout and axis/grid components` – szacowanie szerokości tekstu bez DOM (średni błąd ~2% vs pomiar w przeglądarce), przerzedzanie etykiet, klasy `.tc-axis*`, `.tc-tick*`, `.tc-grid*`.
- [x] 13. `feat(core): add Chart class` – config, shared ResizeObserver + rAF scheduler, `update`/`destroy`, czyste `buildChart()` + `chartToString()` do SSR, typy opcji wnioskowane z typu wykresu.
- [x] 14. `feat(core): add base stylesheet with css variables` – paleta, dark mode, reduced motion; 8 kolorów zwalidowanych pod CVD (jasny i ciemny), tekst osi WCAG AA, eksport `@tabler/charts/style.css`. Uwaga: 3 jasne kolory mają < 3:1 na białym tle → tooltip (20) i tabela danych (23) są wymagane.
- [x] 15. `feat(core): add line chart` (+ demo; przerzedzanie etykiet zachowuje ostatnią etykietę) – wspólny layout kartezjański w `charts/cartesian.ts` (domena Y, marginesy, clip), wejście `@tabler/charts/line`; `Chart` + `line` ≈ 7 kB gzip.
- [x] 16. `feat(core): add area chart` (+ demo) – gradient przez jedną wspólną maskę (kolor z CSS serii, siła z `--tc-area-gradient-*`), obszary zawsze pod liniami, wejście `@tabler/charts/area`.
- [x] 17. `feat(core): add bar chart (grouped)` (+ demo) – słupki ≤ 24 px, odstęp 2 px, zaokrąglony tylko koniec z danymi (`barPath()`), wartości ujemne w dół (`.tc-bar-negative`), wejście `@tabler/charts/bar`.
- [x] 18. `docs: add playground app` – Vite, strona z line/area/bar, przełącznik light/dark. **Zrobione wcześniej (po kroku 14)**: playground na https://tabler-charts.vercel.app, importuje bibliotekę ze źródeł; od teraz każdy krok z nowym typem wykresu / funkcją dodaje swoje demo.

### M2 – Interakcje i a11y
- [x] 19. `feat(core): add event delegation and nearest-point hit testing` – `ctx.onHitTest()` (layout liczony raz), `categoryHitTester()`, zdarzenia `hover`/`click`, `chart.hitTest()`, odświeżanie hover po zmianie danych, dotyk.
- [x] 20. `feat(core): add tooltip and crosshair` (+ dema) – warstwy hover (crosshair / pas kategorii / aktywne punkty) w drzewie SVG z cache treści typu wykresu, tooltip HTML (`.tc-tooltip`, `format`, `footer`), pozycjonowanie z odbiciem przy krawędzi, opcje `tooltip` / `crosshair`.
- [x] 21. `feat(core): add legend with series toggle` – legenda HTML (przyciski z `aria-pressed`), auto od 2 serii, `ChartType.legend()` (gotowe pod wycinki pie), ukryte serie zachowują slot koloru, `toggleSeries()`, zdarzenie `legend-toggle`, `Series.hidden`.
- [x] 22. `feat(core): animate data updates via css transitions` – przejścia `d`/`cx`/`cy`/`transform` na tych samych węzłach, wejścia (odsłanianie linii, wzrost słupków od bazy, fade), bez animacji przy zmianie rozmiaru, `animate: false`, wszystko przez `--tc-duration`. Safari: `d` nie animuje się (przeskok).
- [x] 23. `feat(core): add accessibility (title/desc, keyboard nav, data table)` – ukryta (lub widoczna) tabela danych, nawigacja strzałkami / Home / End / Esc z tooltipem, komunikaty `aria-live`, fokus na SVG; poprawka SSR: puste elementy HTML zamykane jawnie.

- [x] 24a. `refactor(core): move tooltip, legend, table and keyboard into plugins` – `ChartPlugin` (hooks: beforeRender / layers / svgAttrs / afterRender / reservedHeight / destroy), wtyczki `highlight`, `tooltip`, `legend`, `dataTable`, `keyboard`; `@tabler/charts` = `Chart` z domyślnymi wtyczkami, `@tabler/charts/core` = goły `Chart`. Rozmiar: core + line 9,2 kB gzip, domyślny Chart + line 11,3 kB (zysk ~2 kB; dalsza optymalizacja w M5).

### M3 – Kolejne typy
- [x] 24. `feat(core): add stacked and horizontal bars` (+ dema) – `stackSeries()` (dodatnie w górę, ujemne w dół, tryb `'percent'`), `stacked` dla `bar` i `line`/`area`, `orientation: 'horizontal'` dla `bar`; 3 commity: stacked bars, stacked areas, horizontal bars.
- [x] 25. `feat(core): add arc generator and pie/donut chart` (+ demo) – `arcPath()` zgodny z d3-shape (60k przypadków), odstęp 2 px o stałej szerokości, `pie` / `donut` z sumą w środku, wycinki w legendzie / tabeli / klawiaturze, tooltip z udziałem, aureola przy hover (`Hit.mark`), wejście `@tabler/charts/pie`.
- [x] 26. `feat(core): add scatter chart` (+ demo) – dwie osie liczbowe (`domainOf()`), bąbelki proporcjonalne polem (`size`), najbliższy punkt w 2D (wyszukiwanie binarne po x), aureola przy hover, klawiatura po punktach, tabela punktów, wejście `@tabler/charts/scatter`.
- [x] 27. `feat(core): add sparkline` (+ demo z kafelkami) – warianty line/area/bar, bez osi/legendy/tabeli, dopasowany zakres dla linii, kropka na ostatniej wartości, znaczniki min/max, tooltip, wejście `@tabler/charts/sparkline`.
- [x] 28. `feat(core): add time and log scales` (+ demo) – `time()` z tickami kalendarzowymi (sekundy…lata, lokalnie / UTC, większa jednostka na granicy), `log()`; `x: { type: 'time' }` dla line/area (prawdziwe odstępy, binarne szukanie najbliższego punktu), `y: { scale: 'log' }` dla wszystkich osi wartości; 2 commity.
- [x] 29. `perf(core): add LTTB decimation module` (+ demo 50k punktów) – `lttb()` / `lttbIndices()` z zachowaniem przerw i wyrównaniem do baz stosów, opcja `decimate: N` w line/area, wejście `@tabler/charts/decimate`; do tego limit 1000 wierszy tabeli danych, `extent()` zamiast spread, szybszy `thinTicks`. 50k punktów: 22 ms (z decymacją) / 58 ms.

### M4 – Adaptery
- [x] 30. `feat(elements): add <tabler-chart> web component` (light DOM, atrybuty, eventy) – pakiet `@tabler/charts-elements`: `defineChartElement()` (rejestracja na żądanie, bez efektów ubocznych importu; wszystkie typy i wbudowane pluginy) oraz `@tabler/charts-elements/core` z wybranymi typami i pluginami; dane z `<script type="application/json">` lub property `data`, typ i wspólne opcje w atrybutach, reszta w `options` (atrybut JSON / property), zdarzenia `tc-hover` / `tc-click` / `tc-legend-toggle` / `tc-render`, obserwacja zmian skryptu (frameworki), `display: block` z zerową specyficznością, demo w playgroundzie.
- [x] 31. `feat(elements): add shadow dom mode and cdn iife build` – `@tabler/charts-elements/shadow` (osobne wejście, więc tryb light za nie nie płaci): shadow root ze wspólnym arkuszem przez `adoptedStyleSheets` (fallback `<style>`), tokeny przepisane z `:root` na `:host` przy buildzie, `data-theme` na elemencie, części `::part(root | chart | legend | tooltip | table)`, ponowne użycie deklaratywnego shadow root; `dist/tabler-charts.min.js` (IIFE, globalny `TablerCharts`, pola `unpkg` / `jsdelivr`) rejestruje element i wstrzykuje style (`data-no-styles` wyłącza), 29 kB gzip razem z CSS.
- [x] 32. `feat(react): add react components and useChart hook` + SSR – pakiet `@tabler/charts-react`: `<LineChart>`, `<BarChart>`, … (po jednym na typ, czyste wywołania, więc nieużywane typy znikają przy tree-shakingu), `<TablerChart type={…}>`, `useChart(config)` dla własnego elementu; propsy = konfiguracja (porównywane klucz po kluczu), `onHover` / `onClick` / `onLegendToggle` / `onRender` (zawsze najnowsze), ref = instancja `Chart`, `className` / `style` kontenera; SSR przez `chartToString` z identyfikatorami z `useId()` (hydratacja bez ostrzeżeń, przeglądarka przejmuje SVG w miejscu), `'use client'` w buildzie, React 18/19; demo w playgroundzie.
- [x] 33. `feat(vue): add vue components` + SSR – pakiet `@tabler/charts-vue` (Vue 3.5+, funkcje render, bez SFC): `<LineChart>`, `<BarChart>`, … i `<TablerChart :type>`, opcje jako atrybuty (kebab-case → camelCase, porównywane klucz po kluczu), `data` obserwowane głęboko (mutacje w miejscu też aktualizują wykres), emity `hover` / `click` / `legend-toggle` / `render`, `expose({ chart })`, `class` / `style` na kontenerze, `useChart(el, config)`; SSR (także Nuxt) przez `chartToString` z identyfikatorami z `useId()`, hydratacja bez ostrzeżeń; demo w playgroundzie.
- [x] 34. `feat(bootstrap): add bootstrap css/scss mapping and data-api` – pakiet `@tabler/charts-bootstrap`, 2 commity: (1) `scss/_charts.scss` + `dist/bootstrap.css` (0,47 kB gzip) mapują tokeny na zmienne Bootstrapa 5.3 (czcionka, kolory, ramki, promień, cień, seria 1 = `--bs-primary`), deklarowane na `:root` i każdym `[data-bs-theme]`, z fallbackami; serie 2–8 zostają ze zwalidowanej palety (żółty/różowy Bootstrapa nie przechodzą testów CVD); wszystko jako `!default` w SCSS. (2) data-API: `init()`, `observe()`, `getChart()`, `dispose()`; `data-tc-chart` + `data-tc-*` jako opcje, dane z `data-tc-src` (fetch, `aria-busy`), inline JSON lub `data-tc-data`, zdarzenia `tc-*` i `tc-error` (błędna deklaracja nie zatrzymuje reszty); `dist/tabler-charts-bootstrap.min.js` sam wstrzykuje style i inicjalizuje (`data-observe`, `data-no-styles`); demo na prawdziwym Bootstrapie w iframe.
- [x] 35. `feat(bootstrap): add tabler preset` – `scss/_tabler.scss` (`@forward` mapowania z konfiguracją, działa z `@use … with` i z `@import`) + `dist/tabler.css`: zmienne `--tblr-*` przy atrybucie `data-bs-theme` (nowe `$tc-theme-attribute` / `$tc-theme-scopes`), zakresy także dla `data-bs-theme-primary` / `-base` / `-font` / `-radius`, tło karty `--tblr-bg-surface`, szary `--tblr-secondary`; primary Tablera przechodzi walidację z paletą w obu trybach; demo na prawdziwym `@tabler/core` w iframe.
- [x] 36. `docs: add ssr examples (next, nuxt, astro)` – `examples/` w workspace: Next 16 (App Router, wykresy w Server Component, Client Component z `onHover`), Nuxt 4 (hydratacja, `@hover`, reaktywne dane zmieniane w miejscu), Astro 7 (`chartToString()` jako statyczne SVG bez JS i wyspa `<tabler-chart>` wokół SVG z serwera); budowane w CI (`pnpm examples:build`); sprawdzone: SVG w surowym HTML serwera, hydratacja bez ostrzeżeń, bez duplikatów, interakcje.

### M6 – Typy z Tablera
Typy używane w kartach i dashboardach tabler/tabler (nie na stronach demo ApexCharts), wg liczby użyć.
- [x] 41. `feat(core): add gauge chart` (+ demo, 3 kafelki w galerii) – `gauge` (radial bar): wartość jako łuk na torze, udział i nazwa w środku (`center`), `max`, `startAngle` / `angle` (pełny pierścień, tarcza 270°, półkole), grubość / odstęp / zaokrąglenie, kilka współśrodkowych pierścieni z legendą i tabelą, tooltip z udziałem, płynne przejścia `d` (`arcPathStable`), wejście `@tabler/charts/gauge`.
- [x] 42. `feat(core): dash and width per series` – `series[].dash` (px lub pełne `stroke-dasharray`) i `series[].width` jako `--tc-series-dash` / `--tc-series-width` na grupie serii (`y.max` już było); kafelek „This week vs. last” w galerii.
- [x] 43. `feat(core): mixed series in bar charts` – `series[].type: 'bar' | 'line' | 'area'` w wykresie `bar`: linie przez środki pasm nad słupkami, poza stosem (ale w domenie osi), w tooltipie / legendzie / tabeli jak każda seria, `curve`; kafelki „Spend and leads” i „Mentions” w galerii.
- [x] 44. `feat(core): tristate sparkline` – `variant: 'tristate'`: liczy się tylko znak (wygrana w górę, strata w dół w `--tc-negative-color`, remis jako kreska na linii środka); kafelki w demie sparkline i galerii.
- [x] 45. `feat(core): add heatmap chart` (+ demo, kafelki w galerii) – wiersze = serie, kolumny = etykiety (te same dane co line/bar), jedna barwa od pustego odcienia do pełnego koloru (`color-mix`, `--tc-heat-color` / `--tc-heat-empty`), `min` / `max`, odstęp i zaokrąglenie komórek, puste komórki dla `null`, pierścień przy hover, tooltip z całą kolumną i aktywnym wierszem, klawiatura w 2D, tabela, wejście `@tabler/charts/heatmap`.
- [x] 46. `feat(core): add candlestick chart` (+ demo, kafelek w galerii) – `candlestick` (OHLC): knot low–high i korpus open–close, zielony przy wzroście (`--tc-up-color`), czerwony przy spadku (`--tc-negative-color`), wspólne osie / siatka / format dat (`x.type: 'time'`), tooltip Open/High/Low/Close w kolorze świecy, tabela, wejście `@tabler/charts/candlestick`.

### Dalsze funkcje
- [x] 47. `feat(core): add annotations` – `annotations` w line / area / bar (także poziomych) / candlestick: linia przy wartości (`y: 99.9`), pasmo wartości (`y: [40, 60]`), linia przy kategorii lub dacie na osi czasu (`x: 'Jun'`), pasmo kategorii (`x: [a, b]`); etykieta (`label`, `position`), kolor (`--tc-annotation-color`), klasa; pasma pod seriami, linie i etykiety nad nimi (pod osiami); wartości adnotacji wchodzą do domeny osi, adnotacje poza stałym zakresem są pomijane; przełącznik w demie line i 2 kafelki w galerii.
- [x] 53. `feat(core): add radar chart` (+ demo, 2 kafelki w galerii) – `radar`: szprycha na etykietę, wielokąt na serię (te same dane co line/bar), wypełnienie (`fill`), kropki (`points`), pierścienie jako wielokąty lub okręgi (`grid`), oś promieniowa `r` (`min` / `max` / `ticks` / `format` / `show`); promień dopasowany do etykiet szprych (z minimum, za długie etykiety są przycinane wielokropkiem); ścieżki o stałej strukturze (braki w środku), więc dane się płynnie zmieniają; seria rośnie ze środka; hover po najbliższej szprysze z linią wzdłuż niej (`Hit.guide`), tooltip, klawiatura, tabela; wejście `@tabler/charts/radar`.
- [x] 54. `feat: add radar to the adapters` – `RadarChart` w React / Vue, typ `radar` w `<tabler-chart>` i data API Bootstrapa (i w buildach CDN).
- [x] 55. `feat(core): export charts as svg and images` – `@tabler/charts/export` (także w `@tabler/charts`): `exportSVG()` – samodzielny SVG z wpisanymi obliczonymi stylami (motyw CSS i zmienne `--tc-*` jadą razem z plikiem), transformacje CSS jako atrybuty `transform`, bez warstw hovera i ukrytych elementów, z legendą w układzie ze strony (`legend: false` ją pomija), tłem `--tc-surface` (`background`), `<title>`; trwające animacje są najpierw kończone. `exportImage()` – PNG / JPEG / WebP przez canvas w skali `scale` (domyślnie 2×). `downloadChart()` – plik o nazwie z tytułu wykresu. Demo „Export” z podglądem, test e2e (pobrany SVG wyrenderowany na pustej stronie, rozmiar PNG).
- [x] 56. `perf(core)`: wydajność aktualizacji – legenda mierzona tylko przy `height: 'container'` (wymuszony layout przy każdym renderze), ukryta tabela aktualizowana w wolnej chwili (`idle.ts`) i nie przy resize, rozmiar czcionki nie czytany przy `setData`, brak przejść powyżej 1000 elementów (chyba że `animate: true`), scatter jako jedna ścieżka na serię (9000 punktów: aktualizacja 71 → 28 ms), `[data-resizing]` przez `--tc-duration` zamiast selektora `*`. Selektory CSS to <3% czasu przeliczania stylów – reszta zostaje.
- [x] 57. `perf(core)`: odchudzenie `chart.ts` / `cartesian.ts` – oś czasu w module `time`, zakotwiczenie tooltipa w module tooltipa (`hitAnchor`, `chart.pointer`), prostsza nazwa dostępna, nasłuch wskaźnika jako plugin `pointer()` (włączany przez `highlight()` i `tooltip()`). `core + line` 10,99 → 10,52 kB.
- [x] 58. Przypadki brzegowe – strona `cases.html` w playgroundzie (81 kart: życiowe dane, puste i zdegenerowane dane, ekstremalne liczby, etykiety, osie czasu, rozmiary, kombinacje opcji) i test `cases.spec.ts` (błędy, NaN, tekst poza wykresem, nakładanie etykiet, tooltip w karcie). Znalezione i naprawione: tooltip i legenda przy długich nazwach, nakładające się etykiety osi wartości na niskich wykresach, trzy cyfry znaczące w tooltipach osi kompaktowych (`formatDetail`), szerokość znaków CJK i emoji, etykiety adnotacji na liniach innych adnotacji, etykiety osi przy krawędzi.
- [x] 59. Firefox i WebKit – przypadki brzegowe, axe i eksport w trzech silnikach (też w CI). Znalezione i naprawione: tryb shadow nie widział ciemnego motywu przodka poza Chromium (`:host-context` → `data-tc-theme`), Safari nie animuje `d` w CSS (`@tabler/charts/morph`: interpolacja ścieżek w JS tylko tam, gdzie `CSS.supports('d')` jest fałszem).
- [x] 60. Wrogi CSS strony i nietypowe kontenery – `environments.html` (20 przypadków, każdy na własnej stronie `environment.html?case=`): Tailwind preflight, reboot Bootstrapa, `* { transition }`, reguły na `svg` i `text`, `letter-spacing`, `line-height`, RTL, duży font root; ukryty na starcie, `<details>`, flex, grid, `transform: scale`, `zoom`, padding i ramka, przewijany kontener, `overflow: hidden`, komórka tabeli, `<span>`. Test w trzech silnikach: rozmiar, wykres w kontenerze, strona nieposzerzona, etykiety w środku i rozłączne, tooltip właściwego słupka przy wskaźniku. Znalazł: reguła `text { font-size }` strony zmieniała etykiety wykresu (rozjeżdżały się z pomiarem) → `.tc-chart :where(text) { font: inherit }`; dziedziczony `letter-spacing` / `word-spacing` / `text-transform` poszerzał etykiety osi poza wykres (Firefox na Linuksie) → reset na `.tc-chart`; trzeci link nawigacji poszerzał playground na telefonie → nagłówek się zawija.
- [x] 61. Ścisłe CSP (`style-src 'self'`, bez `'unsafe-inline'`) – test w trzech silnikach z prawdziwym nagłówkiem: brak naruszeń i każdy `style` zastosowany. Znalazł: patcher ustawiał style przez `setAttribute` (zablokowane: kolory serii, przesunięcia tortu i gauge, siatka, ticki, heatmapa, legenda) → `style.cssText` (CSSOM, dozwolone); hydratacja nie ustawiała zablokowanych stylów z markupu SSR → ustawia je ponownie; `<tabler-chart>` wstrzykiwał `<style>` → konstruowany arkusz; skrypty CDN przekazują `nonce` swojego `<script>` do wstrzykiwanych stylów. Markup z serwera (SSR, adaptery React i Vue) nadal wywołuje raporty przy parsowaniu – opisane w README, z `style-src-attr 'unsafe-inline'` jako wyjściem.
- [x] 62. Złe dane wejściowe – fuzzer (`bad-data.test.ts`): śmieci w każdym miejscu danych każdego typu (`null`, stringi, `NaN`, `Infinity`, ±1e308, 5e-324, obiekty, daty), zła struktura, śmieci w granicach osi i adnotacjach; SSR i DOM z aktualizacją i hoverem, sprawdza wyjątki, `NaN`/`Infinity`/`undefined` w atrybutach i w tekście. Znalazł kilkadziesiąt rodzajów błędów (wyjątki przy złej strukturze, `NaN` w ścieżkach i stylach, `Invalid time value`, `Invalid array length`) → `ChartType.clean`: każdy typ czyści swoje opcje przy wejściu (konstruktor, `update()`, `chartToString`), adnotacje czyszczą się przy renderze; liczby spoza ±1e300 to luki, poniżej 1e-300 zero; `toMs` przez `Date` (znaczniki spoza zakresu dat to nie daty); wyjątek jednego zadania w kolejce klatki nie zatrzymuje innych wykresów (zgłaszany osobno). Koszt: ~0,15–0,2 kB gzip na typ, budżety podniesione. Przy okazji: happy-dom trzyma pamięć zniszczonych wykresów z legendą lub tabelą (~0,5 MB każdy); w Chromium zmierzone – brak wycieku.
- [x] 63. Przejścia między stanami skrajnymi – `transitions.test.ts`: aktualizacje między stanami każdego typu (pusto, jeden punkt, zera, ujemne, setki punktów, 9 serii, wszystko ukryte, przesunięte okno, stacked / percent / poziomo, zmiana typu; 3000+ par) muszą dać ten sam DOM co świeży wykres, a ścieżki, które zostają, te same komendy (inaczej CSS nie morfuje, tylko skacze). `transitions.spec.ts` (Chromium, Firefox; strona `sandbox.html`): wszystkie animacje zatrzymane w połowie – element, który zostaje, leży między startem a końcem, nowy w wykresie, nic nie liczy się do `NaN`. Znalazł: area zwykła ↔ stacked skakała (płaski dół rysowany linią, stacked krzywą) → dół tą samą krzywą; słupki pionowe ↔ poziome skakały (`V`/`H` w innej kolejności) → oba kierunki jako `M L A L A L Z`; świece się nie animowały (ciało `rect` bez przejść) → ścieżka z przejściem `d` i koloru.
- [x] 64. Wycieki i cykl życia – `lifecycle.spec.ts` na `sandbox.html` (teraz też z adapterami). Wycieki (Chromium, liczniki CDP po GC): `Chart` każdego typu, `<tabler-chart>` w light i shadow DOM, data-API, React, Vue i kontener usunięty bez `destroy()` – po 200 cyklach montowania, aktualizacji, hovera, legendy i klawiatury węzły i listenery bez zmian, sterta stabilizuje się na kilkuset KB (`LEAK_LONG=1` – trend po 2000 cyklach). Cykl życia (3 silniki): czysty kontener po `destroy()`, wywołania po `destroy()`, drugi wykres na tym samym elemencie, element przeniesiony i dodany z powrotem, React StrictMode, odmontowanie zaraz po renderze, Vue KeepAlive, data-API dwa razy, `destroy()` w handlerze, dane przed dodaniem elementu, wykres zbudowany przed dodaniem kontenera. Znalazł: drugi `Chart` na tym samym elemencie nie niszczył pierwszego (oba rysowały w jednym svg i odpowiadały na hover) → jeden wykres na element; kontener usunięty bez `destroy()` zostawał w pamięci na zawsze (~95 węzłów i 20 KB na wykres; trzymał go wspólny `ResizeObserver`) → odłączone elementy przestają być obserwowane, `resize()` obserwuje je znowu, adapter Vue robi to w `onActivated`. Przy okazji: happy-dom trzyma pamięć wykresów z legendą lub tabelą, Chromium nie.
- [x] 65. `feat(core): add pattern fills` – wzory dla daltonistów, druku w skali szarości i forced colors (`@tabler/charts/patterns`, w `@tabler/charts` zarejestrowane). Opcja `patterns`: `true` zawsze, `'auto'` (domyślnie) tylko w forced colors, `false` nigdy; atrybut `patterns` w `<tabler-chart>`, `data-tc-patterns` w data-API. Każda pozycja legendy dostaje `<pattern>` 8×8 (kolor serii + linie lub kropki w `--tc-pattern-color`, domyślnie kolor tła; 8 kształtów: ukośne, kropki, ukośne odwrotne, poziome, kratka ukośna, pionowe, siatka, kreski; seria 9+ wspólny), korzeń svg zmienne `--tc-pattern-N: url(#…)`, sloty w CSS mapują je na `--tc-series-pattern`. Wypełniane: słupki, obszary (krycie min. 0,4), wycinki, gauge, radar, bąbelki; linie dostają kreskowanie slotu. Znaczniki legendy i tooltipa tymi samymi kształtami w CSS (gradienty – bez dodatkowych svg w legendzie). Forced colors: Canvas + CanvasText, obrys. Eksport zachowuje wzory i legendę. `normalizeStyle` przepuszcza lokalne `url(#id)` (nic nie ładują). Demo „Pattern fills”, `patterns.spec.ts` (3 silniki, forced colors w Chromium).
- [x] 66. `perf(core)`: odchudzanie z powrotem poniżej 11 kB – `core + line` 11,08 → 10,93 kB gzip. Granice osi (`min`, `max`, `ticks`) sprawdzane tam, gdzie są czytane (`domainOf`, oś log, `tickCount`) zamiast kopiowania opcji osi przy wejściu (−63 B); `dash` pilnowane w `seriesAttrs`; wspólne sprawdzanie cyfr w `format.ts`; klasy znaków w `estimateTextWidth` jako stringi zamiast `Set`; drobiazgi w `chart.ts` i `stack.ts`. Próby, które gzip ukarał (krótsze `normalizeClass`, scalone wyrażenie `UNSAFE`), wycofane. Fuzzer złych danych znalazł przy okazji oś log z `min: "Infinity"` → `finite()` i tam. Budżety zaostrzone do obecnych rozmiarów.
- [x] 67. `feat(core): add value labels` – `valueLabels: true` (`@tabler/charts/value-labels`, w `@tabler/charts` zarejestrowane; atrybut `value-labels` w `<tabler-chart>`, `data-tc-value-labels` w data-API) pisze wartości na znakach, wyliczane z interakcji typu (jeden mechanizm dla wszystkich, działa też w SSR): słupki na końcu (za mało miejsca – w środku; szersza etykieta może odsunąć się od wyższego sąsiada), segmenty stacked i komórki heatmapy w środku, wycinki swój udział, linie i scatter nad ostatnim punktem (`points: 'all'` – każdym), `format` nadpisuje format osi. Etykieta, która nie mieści się w znaku lub wykresie albo zakryłaby inną etykietę lub znak, jest pomijana – nic się nie nakłada. Tekst w kolorze tekstu z obwódką tła (czytelny na każdym znaku, oba motywy, forced colors), przesuwa się z danymi. `HitItem.box` (prostokąt znaku) z kotwic słupków i komórek. Koszt rdzenia ~30 B (`core-line` 10,99 kB), moduł ~0,9 kB. Testy: położenie dla każdego typu, 120 losowych wykresów bez nakładania się, fuzzer złych danych z `valueLabels`; demo „Value labels”.
- [x] 68. `feat(core): add synced hover` – opcja `sync: 'grupa'` (wtyczka `sync()`, w domyślnym `Chart`; atrybut `sync` w `<tabler-chart>`, `data-tc-sync` w data-API): wykresy z tej samej grupy podświetlają kategorię spod wskaźnika w każdym z nich, z crosshairem i tooltipem, i gasną razem. Kategorie dopasowane po etykiecie (indeks etykiet w pamięci podręcznej na render), wykres bez etykiety gaśnie; prowadzi tylko wskaźnik (klawiatura zostaje w swoim wykresie, przekazane podświetlenie nie idzie dalej). Grupy trzymają wykresy przez `WeakRef` – zapomniany wykres jest zwalniany (scenariusz `forgotten` w teście wycieków z `sync`, bez `WeakRef` 22 tys. węzłów). Testy jednostkowe, `sync.spec.ts` w 3 silnikach (prawdziwa mysz na demie „Synced hover”). Koszt ~0,27 kB w pakietach z domyślnymi wtyczkami, rdzeń bez zmian. Przy okazji: Firefox i WebKit uruchamiają wszystkie testy poza pikselowymi (`testIgnore` zamiast rosnącej listy).
- [x] 69. `docs: add usage examples to the demos` – pod każdym demem zwijany blok „Usage” z przykładem i przyciskiem kopiowania. Przykłady to prawdziwe pliki (`apps/docs/src/examples/<id>.ts` / `.html`), ładowane jako tekst (`import.meta.glob`, `?raw`) i sprawdzane przez TypeScript razem z aplikacją – przykład z nieistniejącą opcją nie przejdzie `pnpm check`.
- [x] 70. `feat(core): add point shapes` – `shapes: true` (domyślnie razem z `patterns: true`; `@tabler/charts/point-shapes`, w `@tabler/charts`; atrybut `shapes` w `<tabler-chart>`): punkty linii, radaru i scattera oraz aktywne punkty hovera dostają kształt slotu (kółko, kwadrat, trójkąt, romb, trójkąt w dół, plus, krzyżyk, gwiazda; seria 9+ kółko), znaczniki legendy i tooltipa te same kształty w CSS (`clip-path`, pełny kształt zamiast wzoru). Kształty o stałych komendach – morfują z danymi. Rdzeń płaci za jeden ogólny krok `features.post` (`addPost`), w którym kształty podmieniają kółka punktów, a etykiety wartości dokładają swoją warstwę – `core-line` 10,98 kB, mniej niż sam kod etykiet wcześniej. Zmiana zachowania: bez modułu na rdzeniu `valueLabels` i `shapes` nic nie robią (zamiast błędu). Przy `'auto'` w forced colors kształtów nie ma (geometrii nie przełączy CSS), linie rozróżnia tam kreskowanie.
- [x] 71. `feat(core): let tooltips leave a container that does not clip` – tooltip mieści się do najbliższego przodka, który obcina zawartość (`overflow` inny niż `visible`, także przez granice shadow DOM), a bez takiego do okna – w wąskich kafelkach pojawia się naturalnie z prawej, zamiast przeskakiwać na lewo. Położenie liczone w pikselach kontenera także przy `zoom` i `transform: scale` przodków. Testy: `cases.spec` – tooltip w oknie, przepełnienie karty mierzone bez tooltipa; `environments.spec` – tooltip nigdy nie ucięty przez obcinającego przodka.
- [x] 73. `feat(core): add a download menu` – opcja `download` (`true` = PNG i SVG, lista formatów, albo obiekt z `filename`, `background`, `legend`, `scale`, `label`): wtyczka `download()` (w domyślnym `Chart`) rysuje w prawym górnym rogu kontenera przycisk `.tc-download` z menu (`role="menu"`, strzałki, Escape, zamykanie kliknięciem obok), a zapis robi `downloadChart()` przez rejestr funkcji (`features.export`): rejestruje go tylko `import '@tabler/charts/export'` (także przy domyślnym `Chart`; `index` re-eksportuje funkcje z wolnego od efektów ubocznych `export-chart.ts`), więc wykresy bez menu nie noszą ~2,5 kB kodu eksportu; buildy CDN mają go w sobie. Atrybut `download` w `<tabler-chart>` (też `::part(download)`), `data-tc-download` w Bootstrapie; demo „Export” ma menu, test e2e pobiera przez nie plik.
- [x] 74. `feat(core): add event markers` – wykres w stylu „widoczność od pierwszej akcji”: adnotacja-punkt z `stem: true` dostaje linię od punktu do osi kategorii, a z `badge: true` etykietę w pigułce (tło, ramka, kropka statusu w `--tc-annotation-color`) nad punktem; każda z nich rysuje punkt jako pierścień (`.tc-annotation-marker`). Linia i pierścień w `--tc-annotation-line-color` (domyślnie kolor adnotacji), więc mogą iść za serią, a kropka statusu zostaje zielona. Pigułki omijają inne etykiety, punkty i linie. `valueLabels: { badge: true }` – wartość w pigułce w kolorze serii (np. bieżąca wartość na końcu linii), przesuwa się z danymi jak zwykłe etykiety. Forced colors: Canvas + CanvasText. Demo „Event markers”, przykład „Usage”. Koszt ~0,4 kB gzip w domyślnym `Chart`, CSS ~0,1 kB; budżety podniesione.
- [x] 75. `feat(core): style radar series one by one` – seria radaru dostaje własne `fill` i `points` (nadpisują opcje wykresu; co nie jest booleanem, nic nie zmienia), legenda radaru pokazuje krótką linię w stylu serii (przerywaną przy `dash`, z kropką przy punktach), a `--tc-radar-ring-fill` cieniuje pierścienie siatki (nakładają się, więc środek jest najciemniejszy). Forced colors: linia legendy CanvasText, pierścienie bez wypełnienia. Strona zrzutu `radar-positioning`.
- [x] 76. `feat(core): add bullet chart` – typ `bullet`: wartość jako pasek na torze `0…max` (domyślnie 100) i kreska celu (`target`) wystająca 4 px poza pasek. `data`: liczba, `{ name, value, target, max }` albo lista takich pasków jeden pod drugim (legenda je przełącza). Opcje `max`, `thickness` (8), `gap` (12), `radius` (połowa grubości), `targetName` (`'Target'`, w tooltipie i tabeli), `format`, `padding`; bez `height`/`aspectRatio` wykres jest tak wysoki jak paski. Tooltip: wartość i cel, obwódka wokół toru. RTL: pasek rośnie od prawej. CSS `--tc-bullet-track-color`, `--tc-bullet-target-color`; forced colors. Wejście `@tabler/charts/bullet`, `BulletChart` w React i Vue, typ `bullet` w `<tabler-chart>` i data API. Demo „Bullet chart”, strona zrzutu `dashboard-positioning` (cały panel Positioning: radar, donut z tabelką, tabela z paskami).
- [x] 77. `feat(core): add trend lines` – `trend` na serii (`@tabler/charts/trend`, w `@tabler/charts` zarejestrowane): `'linear'` (regresja najmniejszych kwadratów), `'movingAverage'` (wsteczna, `window` domyślnie 7, od pierwszego pełnego okna), `'average'`, `'median'`, obiekt z opcjami (`name`, `color`, `dash`, `width`, `class`) albo lista. Line, area i bar (także poziome); w scatterze `'linear'` przez punkty serii. Liczone w `windowed()` z całej serii, przed wycięciem `view` i niezależnie od decymacji (wynik niesie seria pod symbolem `TRENDS`); na osi czasu x to znacznik czasu, na osi log linia jest próbkowana w każdej kategorii. Nie rozszerza osi, chowa się ze swoją serią, nie ma własnej pozycji w legendzie; seria w stosie nie dostaje trendu. Nazwany trend ma wiersz w tooltipie (`Hit.trends`) i kolumnę w tabeli danych oraz CSV, z jednym miejscem po przecinku więcej niż dane serii. Nad słupkami i punktami scattera pod linią leży obwódka w kolorze tła (`.tc-trend-casing`). Eksportowane `linearRegression`, `movingAverage`, `average`, `median`. Poza zakresem: regresja nieliniowa, EMA, wstęgi Bollingera, przedłużanie w przyszłość, etykiety na linii, sparkline / candlestick / radar.
- [x] 78. `feat(core): add waterfall chart` – typ `waterfall`: kroki `[{ name, value, total? }]`, każdy słupek zaczyna się tam, gdzie skończył poprzedni (w górę `--tc-up-color`, w dół `--tc-negative-color`), krok `total` to słupek od zera (`--tc-waterfall-total-color`) ustawiony na swoją `value` albo pokazujący sumę bieżącą. Łączniki między słupkami (`connectors`), `radius`, `maxBarWidth`, `changeName`/`totalName`; tooltip czyta zmianę ze znakiem i sumę bieżącą, etykiety wartości piszą jedną liczbę na słupek. Osie, adnotacje i tabela ze wspólnego układu kartezjańskiego; `WaterfallChart` w React i Vue.
- [x] 79. `feat(core): add boxplot chart` – typ `boxplot`: rozkład wartości w grupach. `data`: `[{ name, values }]` (wykres sam liczy kwartyle, wąsy Tukeya 1,5 wysokości pudełka i wartości odstające; `whiskers: 'minmax'` ciągnie wąsy do skrajnych wartości) albo gotowe pięć liczb `{ min, q1, median, q3, max, outliers? }`. Pudełko od Q1 do Q3 z kreską mediany, wąsy z poprzeczkami, kropki wartości odstających, jeden kolor `--tc-boxplot-color`. Tooltip i tabela czytają pięć liczb (`names` do tłumaczenia); etykiet wartości pudełko nie dostaje. Osie i adnotacje ze wspólnego układu kartezjańskiego; `BoxplotChart` w React i Vue.
- [x] 80. `feat(core): add radial bar chart` – typ `radialBar` (`radial-bar` w znacznikach): słupki zwinięte wokół środka, jeden w drugim, od zewnątrz do środka, wszystkie na wspólnej skali `0…max` (domyślnie okrągła liczba nad największą wartością; `gauge` zostaje dla udziału w maksimum każdego pierścienia). Opcje `max`, `startAngle` (0), `angle` (270), `thickness` (domyślnie słupki wypełniają zewnętrzne 70% promienia, najwyżej 16 px), `gap` (4), `cornerRadius`, `format`, `padding`; `ticks` – wartości skali wokół słupków; `labels` – nazwy przy początku słupków, w części okręgu, którą skala zostawia wolną. Bez nazw (`labels: false`, start z boku albo mniej niż 1/8 okręgu wolne) słupki nazywa i przełącza legenda. Dopasowanie pierścienia do pola wspólne z gauge (`fit-ring.ts`). Wejście `@tabler/charts/radial-bar`, `RadialBarChart` w React i Vue. Demo „Radial bar”.
- [x] 81. `feat(core): add histogram chart` – typ `histogram`: `data` to surowe wartości (wykres sam rozkłada je na przedziały) albo policzone przedziały `[{ from, to, value }]`. `bins`: przybliżona liczba przedziałów (granice na okrągłych liczbach; domyślnie reguła Sturgesa) albo same granice (wartości poza nimi odpadają); najwyższa wartość należy do ostatniego przedziału. Jeden słupek na przedział (`--tc-histogram-color`), `gap` (1 px), `radius`, `name` (`'Count'`), `format` granic (`10–20`). Osie, tooltip, etykiety wartości, adnotacje i tabela ze wspólnego układu kartezjańskiego (oś kategorii z zakresami); `HistogramChart` w React i Vue. `orientation: 'horizontal'` kładzie przedziały wzdłuż osi y (najniższy na dole). Dwie grupy `[{ name, values, color? }]` dzielą przedziały i stoją plecami do siebie wokół wspólnej osi na jednej skali (pierwsza w stronę początku, druga w stronę końca; oś wartości pokazuje wartości bezwzględne), w kolorach serii i z legendą, która je przełącza: poziomo to piramida wieku. Poza zakresem: gęstość przy nierównych przedziałach, histogram skumulowany, więcej niż dwie grupy.
- [x] 82. `feat(core): add slope chart` – typ `slope`: dwa momenty (albo trzy, cztery) obok siebie i prosta linia na serię. Bez osi wartości: pierwsza wartość stoi przed linią, ostatnia za nią razem z nazwą (układ i rozsuwanie etykiet wspólne z `endLabels`). `change` (`true` albo `{ percent, format, name }`) dopisuje zmianę do etykiety, tooltipa i tabeli; `highlight` przygasza pozostałe linie (`--tc-slope-muted-opacity`). Hover i strzałki wybierają całą linię: nowy rodzaj podświetlenia `line` rysuje ją w warstwie hover. Legenda domyślnie wyłączona (`ChartType.showLegend: false`), `legend: true` ją włącza.
- [x] 83. `feat(core): add bump chart` – typ `bump`: ranking serii w czasie. `data` to zwykłe `{ labels, series }` z wartościami, wykres sam liczy miejsca przy każdej etykiecie (najwyższa wartość pierwsza, `ascending` – najniższa; remisy w kolejności serii; `null` nie ma miejsca, a pozostałe się zsuwają). Każda seria to linia przez swoje miejsca, pozioma w każdym punkcie, pierwsze miejsce na górze. Nazwy na końcach linii (`endLabels`, domyślnie) zamiast legendy; linia, która urywa się wcześniej, ma nazwę tam, gdzie się kończy. `points` (`'all'`), `pointRadius` (4), `format` wartości. Tooltip czyta miejsce i wartość (`2 (140)`) w kolejności miejsc, tabela tak samo, CSV same wartości. Seria ukryta w legendzie zachowuje swoje miejsce. `BumpChart` w React i Vue. Poza zakresem: adnotacje, zoom, oś miejsc z własnym zakresem.
- [x] 84. `feat(core): icons beside names` – `icon` na serii, kawałku i pierścieniu: małe SVG (logo, flaga) przed nazwą w legendzie, tooltipie i podpisach na końcach linii (`endLabels`, `bump`). Dane, nie markup: `d` ścieżki w polu 24 × 24 albo `{ viewBox, paths: [{ d, fill, stroke, strokeWidth }] }`, więc nic nie wstrzyknie, a eksport SVG/PNG je zachowuje. Wysokość 1.25em, szerokość z `viewBox` (do 4×); nazwy zostają w jednej kolumnie. Na core `@tabler/charts/icons`. Poza zakresem: podpisy kawałków, węzły sankey, kafelki treemapy, etykiety osi kategorii.

### Jakość
- [x] 48. `test(core): check node identity in the DOM fuzzer` – niezmienniki: hover / leave / klawisz nie zmieniają węzłów ani atrybutów treści, przełączenie serii nie odtwarza innych, aktualizacja nie montuje svg od nowa; `FUZZ_ITERATIONS` / `FUZZ_STEPS` / `FUZZ_SEED`. Znalazł błąd: warstwy svg bez kluczy (pasmo adnotacji przed listą serii odtwarzało wszystkie serie) → `fix(core): key the chart layers`.
- [x] 49. `test: add an axe accessibility audit` – axe-core (WCAG 2.2 AA) na całym playgroundzie w obu motywach i w stanach interaktywnych (tooltip, widoczna tabela, fokus, ukryta seria), w workflow Visual. Znalazł: brak nazwy dostępnej wykresu bez `title` → domyślna nazwa z typu i serii; wykres w shadow DOM ignorował ciemny motyw przodka → `:host-context` (Chromium).
- [x] 50. `test: add phone-width visual tests` – cała galeria przy 375 px (profil Chromium z dotykiem) i tooltip po tapnięciu. Znalazły: etykiety skrajne osi pasmowej i ostatniej kolumny heatmapy poza wykresem, etykiety adnotacji poza wykresem i nachodzące na siebie, bąbelki zasłaniające osie → `fix(core): fit labels and bubbles into narrow charts`.
- [x] 51. `test(core): check that SSR and DOM rendering agree` – losowe konfiguracje każdego typu renderowane obiema drogami muszą dać ten sam wynik (po normalizacji zapisu); 4800 konfiguracji zgodnych. Przy okazji: puste warstwy hovera nie są już renderowane.
- [x] 52. `perf(core)`: odchudzanie poniżej 11 kB – `core + line` 11,28 → 10,85 kB gzip. Do opcjonalnych funkcji trafiły: etykiety dat (`dates`, rejestrują je `/time` i `/candlestick`), dziedzina i podziałka osi log (`log`) oraz hydratacja węzeł po węźle (`@tabler/charts/hydrate`; bez niej serwerowy svg jest podmieniany). `@tabler/charts` i adaptery rejestrują wszystko, więc pełne pakiety urosły o ~0,1 kB rejestracji. Budżety zaostrzone. Mikrozmiany (krótsze nazwy, `AbortController`) nic nie dają: gzip i tak ściska powtórzenia.

### M5 – Wydanie
- [x] 37. `test: add playwright visual regression tests` – Playwright (Chromium) na zbudowanym playgroundzie (`vite preview`): każdy kafelek galerii w trybie jasnym i ciemnym, każde demo (losowe dane z ziarnem, zamrożony zegar), stany interakcji (tooltip i crosshair, pasmo słupka, aureola wycinka, fokus z klawiatury, ukryta seria); wzorce dla Linuksa z obrazu Playwright w CI (`.github/workflows/visual.yml`), lokalne wzorce innych platform poza repo; 2 commity: testy + workflow, potem wzorce.
- [x] 38. `chore: add size budget check` – `pnpm size`: `scripts/bundles.mjs` buduje typowe importy (rolldown, tree-shaking, minifikacja) do `.size/`, a `scripts/check-size.mjs` sprawdza je offline z budżetami z `bundlewatch.config.cjs` (format i jednostki Bundlewatch, 1 KB = 1024 B, gzip 9). Samego Bundlewatch nie uruchamiamy, bo zawsze wysyła wyniki na zewnątrz. **Zrobione wcześniej**, w fazie optymalizacji po M3.
- [ ] 39. `docs: write documentation site`. **Na samym końcu** (decyzja z 2026-10-01): po wszystkich innych krokach, gdy API się ustabilizuje.
- [ ] 40. `chore: add changesets and release 0.1.0`. **Wstrzymane** (decyzja z 2026-10-01): na razie bez wydania – bez changesets, podbijania wersji, `npm publish` i tagów; pakiety zostają na `0.0.0`.

## Weryfikacja
- `pnpm test` – testy jednostkowe skal, ścieżek i snapshoty SVG.
- `pnpm dev` w `apps/docs` – ręczny przegląd wszystkich typów wykresów w light/dark,
  resize okna, hover/tooltip, toggle legendy.
- Test SSR: skrypt Node renderujący wykres do stringa bez DOM.
- `pnpm size` – budżety gzip typowych importów, CSS i plików CDN (offline).
