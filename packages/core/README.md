<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/tabler/tabler-charts/main/docs/images/logo-white.svg">
    <img src="https://raw.githubusercontent.com/tabler/tabler-charts/main/docs/images/logo.svg" alt="Tabler Charts" width="280">
  </picture>
</p>

# @tabler/charts

Zero-dependency SVG charts styled with CSS: the engine, every chart type, the plugins and the stylesheet.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/tabler/tabler-charts/main/docs/images/og-image-dark.png">
    <img src="https://raw.githubusercontent.com/tabler/tabler-charts/main/docs/images/og-image.png" alt="Tabler Charts: charts styled entirely with CSS" width="800">
  </picture>
</p>

```bash
npm install @tabler/charts
```

## Quick start

```js
import { Chart, line } from '@tabler/charts'
import '@tabler/charts/style.css'

const chart = new Chart('#sales', {
  type: line,
  data: {
    labels: ['Jan', 'Feb', 'Mar', 'Apr'],
    series: [
      { name: 'Revenue', values: [42, 51, 47, 63] },
      { name: 'Costs', values: [31, 35, null, 40] }, // null leaves a gap
    ],
  },
  y: { format: { style: 'currency', currency: 'USD' } },
  locale: 'en-US',
})

chart.setData({ labels, series }) // new data animates from the old
```

The chart fills its container's width (height = width / `aspectRatio`, 2 by default) and follows it when it resizes.

## Two entries: everything, or only what you use

| Import | You get |
| --- | --- |
| `@tabler/charts` | `Chart` with every built-in plugin (highlight, tooltip, legend, data table, keyboard) and every optional feature registered |
| `@tabler/charts/core` | A bare `Chart` with no plugins and no features: add what you need |

```js
import { Chart, highlight, tooltip } from '@tabler/charts/core'
import { line } from '@tabler/charts/line'
import '@tabler/charts/time' // only if you use x: { type: 'time' }

new Chart('#el', { type: line, data, plugins: [highlight(), tooltip()] })
```

Chart types have their own entries (`@tabler/charts/line`, `/bar`, `/pie` …). Optional features register themselves when imported:

| Entry | Enables |
| --- | --- |
| `@tabler/charts/time` | `x: { type: 'time' }`: points at their real distance in time, calendar ticks, date labels |
| `@tabler/charts/log` | `y: { scale: 'log' }` |
| `@tabler/charts/decimate` | `decimate: 500` on line and area charts (LTTB downsampling) |
| `@tabler/charts/annotations` | `annotations` on line, area, bar, candlestick and range bar charts |
| `@tabler/charts/end-labels` | `endLabels` on line and area charts: each line named at its end |
| `@tabler/charts/trend` | `trend` on a series: the line of best fit, a moving average, the average or the median; and the functions that work them out |
| `@tabler/charts/icons` | `icon` on series, slices and rings: a small drawing (a logo, a flag) beside each name |
| `@tabler/charts/slice-labels` | `labels` on pie and donut charts: each slice named beside the chart |
| `@tabler/charts/value-labels` | `valueLabels`: values written on the marks |
| `@tabler/charts/point-shapes` | `shapes`: a point shape per series in line, radar and scatter charts |
| `@tabler/charts/patterns` | `patterns`: pattern fills, so series do not depend on color |
| `@tabler/charts/morph` | Moving paths to new data in Safari, where CSS cannot |
| `@tabler/charts/hydrate` | Taking over server-rendered markup node by node (otherwise it is replaced) |
| `@tabler/charts/export` | `exportSVG()`, `exportImage()`, `exportCSV()`, `downloadChart()`, and the `download` menu option (also with the default `Chart`) |
| `@tabler/charts/zoom` | `zoom: true`, `brush: true` and `view` on line, area, bar and candlestick charts (also with the default `Chart`) |

A feature you use but did not import throws an error that names the import. Only `valueLabels`, `shapes` and `trend` are left out without one.

## Chart types

| Type | Data | Notable options |
| --- | --- | --- |
| `line` | `{ labels, series }` | `curve` (`'monotone'`, `'linear'`, `'step'` …), `points` (`'none'`, `'last'`, `'all'`, `'pulse'`), `area`, `stacked`, `connectNulls`, `decimate`, `glow`, `entrance: 'draw'` |
| `area` | `{ labels, series }` | as `line`, filled; `fill: 'gradient' \| 'solid'` |
| `bar` | `{ labels, series }` | `stacked` (`true` or `'percent'`), `orientation: 'horizontal'`, `radius`, `gap` (pixels between bars of a group or stacked segments), `groupPadding` (share of each category left empty between bars or groups, `0…1`, `0.5` by default), `maxBarWidth`, `fill: 'gradient'`, `track`; `series[].type: 'line' \| 'area'` mixes in lines |
| `pie`, `donut` | `[{ name, value }]` | `labels` (names beside the slices), `innerRadius`, `gap`, `cornerRadius`, `maxSize` (largest diameter in pixels; the pie fills the chart without it), `center` (text in the middle), `maxSlices` (the rest is grouped into `othersLabel`) |
| `gauge` | a number, a ring or rings | `max`, `startAngle`, `angle` (`270` for a dial), `thickness`, `maxSize` (largest diameter), `center` |
| `radialBar` | `[{ name, value }]`, from the outside in | bars around a center on one scale; `max` (a round number above the largest value by default), `startAngle`, `angle` (`270` by default), `thickness`, `gap`, `cornerRadius`, `maxSize` (largest diameter), `ticks`, `labels` (names where the bars start; without them the legend names the bars), `format` |
| `radar` | `{ labels, series }` | `grid: 'polygon' \| 'circle'`, `fill`, `points` (both also per series), `r` (radial axis), `maxSize` (largest diameter), `labelWidth` (long spoke labels wrap at their spaces, by default past a quarter of the width); `--tc-radar-ring-fill` shades the rings |
| `sankey` | `{ nodes?, links: [{ from, to, value }] }` | `nodeWidth`, `nodePadding`, `align: 'justify' \| 'left'`, `format`; nodes with a `color` make the legend |
| `parliament` | `[{ name, seats }]` | `total` (vacant seats), `rows`, `angle` (`180` for a hemicycle), `innerRadius`, `gap`, `maxSize` (largest diameter), `center` |
| `treemap` | `[{ name, value }]`, or groups `[{ name, children }]` | `gap`, `radius`, `labels` (names and values in the tiles), `format`, `colorBy: 'value'` (one hue, `--tc-heat-color`, lighter as the value drops) with `min`, `max`, `colors` + `mid` (a scale of colors); `--tc-treemap-opacity` fades the tiles |
| `percentageBar` | `[{ name, value }]` | `order: 'data' \| 'size'`, `maxSlices` (the rest is grouped into `othersLabel`), `gap`, `radius`, `format`; a strip 16 px tall unless `height` is set |
| `waffle` | `[{ name, value }]` | a grid of cells filled row by row from the foot, a cell for each percent by default; `total` (more than the sum leaves empty cells), `unit` (what one cell counts, the grid as tall as it needs), `columns`, `rows`, `gap`, `radius`, `maxSlices` (the rest is grouped into `othersLabel`), `format` |
| `bullet` | `value`, `{ name, value, target }` or a list of them | `max`, `thickness`, `gap`, `radius`, `targetName`, `format`; as tall as its bars unless `height` is set |
| `funnel` | `[{ name, value }]`, in the order of the process | `labels` (name, value and share of the first stage above every stage), `radius`, `format`; `--tc-funnel-color` is the color the stages shade towards |
| `waterfall` | `[{ name, value, total? }]`, in order | each bar starts where the one before ended: up (`--tc-up-color`) or down (`--tc-negative-color`) by its `value`; a `total` step is a bar from zero (`--tc-waterfall-total-color`), set to its `value` or showing the total so far; `connectors`, `radius`, `maxBarWidth`, `groupPadding`, `changeName`, `totalName`, `annotations` |
| `slope` | `{ labels, series: [{ name, values }] }`, two labels as a rule | a straight line per series from its value at the first label to the last, with the values and the names at its ends (no value axis, and no legend unless `legend` is set); hovering picks a whole line; `change: true \| { percent, format, name }`, `highlight` (the names of the lines that matter; the others step back, `--tc-slope-muted-opacity`), `pointRadius`, `x` (`show`, `format`, `utc`, `reverse`), `y` (`min`, `max`, `scale`, `format`) |
| `histogram` | `[12, 15, 21, …]` (values), `[{ from, to, value }]` (counted bins), or two groups `[{ name, values }]` | the values are sorted into bins side by side, one bar per bin as long as its count; two groups share the bins and stand back to back (a population pyramid with `orientation: 'horizontal'`), and make the legend; `bins` (about how many, or the edges themselves), `orientation`, `gap`, `radius`, `name`, `format` (the edges), `annotations`; `--tc-histogram-color` colors the bars without groups |
| `bump` | `{ labels, series }` (the values to rank by) | the series are ranked at each label, and each one is a line through its ranks, the first at the top; equal values rank in the order of the series, a `null` has no rank; `ascending` (the lowest value first), `points`, `pointRadius`, `endLabels` (names at the ends of the lines, in place of the legend; on by default), `format` (the values in the tooltip and the table) |
| `rangeBar` | `[{ name, from, to }]` (dates, or numbers) | `x: { type: 'time' }` for dates (`min`, `max`, `format`, `utc`), `radius`, `maxBarWidth`, `annotations` (`x`: a moment or a period, `y`: a row); ranges with the same `name` share a row |
| `scatter` | `{ labels?, series: [{ name, points: [{ x, y, size?, label?, image? }] }] }` | `radius`, `size` (bubble radii), `imageSize`, `pointLabels`, `quadrants`; points with `size` are bubbles; a point with an `image` (a URL) is drawn as that image, such as a flag or a logo, fitted in a square of `imageSize` (24); `pointLabels: true` writes each point's `label` beside it where there is room; `quadrants: { x, y, labels: { left, right, top, bottom } }` splits the plot in four with two lines crossing at those values (in the middle with `true`) and writes the labels at the ends of the lines, styled with `.tc-quadrant-line`, `.tc-quadrant-label` and `--tc-quadrant-color`; with `labels` (or a text `x`) the x axis shows categories and each point stands at the label its `x` names |
| `heatmap` | `{ labels, series }` (rows) | `min`, `max`, `ranges`, `colors` + `mid` (a scale of colors, `'diverging'` around zero), `colorBy: 'series'`, `levels` (shades in steps), `scale` (a "Less … More" scale below the grid), `x.position: 'top'`, `outlines` (`{ series, x }`: a line around a block of cells, colored by `--tc-outline-color`) |
| `calendar` | `[{ date, value }]`, or `{ series }` of them (added up per day) | `weeks`, `from`, `to` (more than a year is split into bands of twelve months; days out of the range are left out everywhere), `weekStart`, `levels`, `min`, `max`, `colors` + `mid` (a scale of colors, `'diverging'` around zero), `scale`, `dateFormat`; the height follows the range unless `aspectRatio` or `height` is set |
| `map` | `{ PL: 80, DE: 45 }` (a value per region code) | `map` (a map file such as `world` from `@tabler/charts/maps/world`, or the name given with `addMap()`), `min`, `max`, `colors` + `mid` (a scale of colors, `'diverging'` around zero), `markers` (`{ name, lat, lng }`), `lines` (`{ from, to }`), `markerRadius`, `scale`, `zoom`, `view`, `select`, `selected`, `onSelect`; the proportions follow the map unless `aspectRatio` or `height` is set |
| `candlestick` | `[{ x, open, high, low, close }]` | time axes, `maxCandleWidth` |
| `boxplot` | `[{ name, values }]`, or `[{ name, min, q1, median, q3, max, outliers? }]` | a box from the first to the third quartile with the median across it, whiskers and dots for outliers; `whiskers: 'tukey' \| 'minmax'`, `maxBoxWidth`, `groupPadding`, `radius`, `outlierRadius`, `names` (of the five numbers), `annotations`; `--tc-boxplot-color` |
| `sparkline` | `number[]` | `variant` (`'line'`, `'area'`, `'bar'`, `'tristate'`), `point` (`'last'`, `'pulse'`, `'none'`), `markers: 'minmax'` |

`types` (from `@tabler/charts`) has every type by its name, for charts declared in markup (`types[name]`); it brings all of them into the bundle.

Series take `name`, `values`, and optionally `id` (stable identity), `color`, `dash`, `width`, `class` and `hidden`. Two more, `dashFrom` and `threshold`, are [below](#forecasts-and-thresholds).

`hidden: true` starts a series hidden. What the reader then shows or hides in the legend stays with new data and options, until you give another `hidden` for that series than the last time, or another kind of chart.

Cartesian charts share two axes:
- `x`: `format`, `type: 'time'`, `utc`, `grid`, `line`, `show`, `title`, `rotate` (labels turned 90°, so that many or long categories all keep theirs).
- `y`: `min`, `max`, `zero`, `nice`, `ticks`, `format`, `scale: 'log'`, `grid`, `show`, `title`.
- `y2`: the same as `y`, for series with `axis: 'y2'`.

A value past `min` or `max` is cut at the edge of the plot. Its tooltip points at that edge and shows the real value, and a bar that is cut keeps its value label inside. In the hits of `hover` and `click` such an item has `outside: true`.

Dates can be a `Date`, a timestamp or text. Text without a time zone is read on the clock of the chart: local time, or UTC with `utc: true`. So `'2026-01-01'` is the first of January in every time zone, with and without `utc`. A `Date`, a timestamp and text with a zone (`'2026-01-01T12:00Z'`) are moments: `utc` decides which day they show as. Set `utc: true` for moments that are rendered on a server.

An axis `title` names the axis (a unit, for example): `y.title` is turned 90° beside the value axis — on the right in an `rtl` chart — and `x.title` sits below the categories. Style both with `.tc-axis-title`.

A series with `axis: 'y2'` is drawn against a second value axis on the right (on the left in `rtl`), with its own scale; `y2` takes the same options as `y`. Use it for series in different units, such as daily sales as bars and the average price per person as a line:

```ts
new Chart('#chart', {
  type: bar,
  data: {
    labels,
    series: [
      { name: 'Net revenue', values: revenue },
      { name: 'Net revenue / PAX', values: perPax, type: 'line', axis: 'y2' },
    ],
  },
  y: { title: 'Net revenue' },
  y2: { title: 'Net revenue / PAX' },
})
```

Series on `y2` stay out of stacks (their bars stand beside the stack), and the grid lines follow `y`. Line, area and vertical bar charts.

A number `format` is `Intl.NumberFormat` options or a function. `notation: 'compact'` shortens long numbers in the locale's words ("1.1M", "1,1 mln" in Polish); `compactSymbols` writes suffixes of your own in the locale's separators instead. An axis adds the digits that tell its ticks apart ("10.2K", "10.4K"), unless the format sets its own (`maximumFractionDigits`):

```js
y: { format: { notation: 'compact', compactSymbols: true } }            // 1K, 1,1M, 2,5B in pl-PL
y: { format: { notation: 'compact', compactSymbols: ['k', 'M', 'G'] } } // 1k, 1.1M, 2.5G
```

The tooltip and the data table keep three digits of a short number ("24.8K" where an axis or a tile says "25K"), unless the format sets its own digits.

`prefix` and `suffix` put text around the number without scaling it, so charts declared in JSON or markup need no function. Write the space yourself where you want one; a minus sign stays in front of the prefix:

```js
y: { format: { suffix: 'K' } }   // 12 → 12K, for data already in thousands
y: { format: { suffix: ' kW' } } // 1234.5 → 1,234.5 kW
y: { format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0, suffix: ' / mo' } } // $12 / mo
```

They also share `annotations`:

```js
annotations: [
  { y: 99.9, label: 'SLA' },             // a line at a value
  { y: [40, 60], label: 'Normal' },      // a band between values
  { x: 'Jun', label: 'Launch' },         // a line at a category (or a date)
  { x: 'Jun', y: 42, label: 'Peak' },    // a point: a dot with its label
]
```

With `x: { type: 'time' }` a date is found however it is written: text, a `Date` or a timestamp. This goes for annotations, `dashFrom` and `highlightLabel()`. On bars and candles a date without a category of its own (a Saturday among trading days) stands in the gap between its neighbours, and a band covers the categories within it. `dashFrom` starts at the next category, and `highlightLabel()` finds none.

An annotation also takes `color`, `position` (`'start'` or `'end'`, where the label sits), `dash` (the dashes of its line: a length in pixels or a `stroke-dasharray` such as `'6 3'`, `0` for a solid line) and `labelBackground: true`, which draws the label on a box in the surface color so it reads where it crosses lines and points (style it with `.tc-annotation-label-bg`).

A point has three more styles:

```js
annotations: [
  { x: 'Jun', y: 42, label: 'Record month', callout: true },       // the label in a box, with a line back to the point
  { x: 'Mar', y: 31, label: 'Launch', stem: true, badge: true },   // a line down to the axis, the label in a pill
]
```

- `callout: true` sets the label off from the point, clear of other annotations where there is room. It can lie over the lines of the series. It takes the place of a `badge`.
- `stem: true` draws a line from the point to the category axis.
- `badge: true` puts the label in a pill above the point, with a status dot in the annotation's `color`.

A point with a `stem` or a `badge` is drawn as a ring. `--tc-annotation-line-color` colors stems and rings apart from the status dot.

### Forecasts and thresholds

`dashFrom` on a series says where the actual figures end and a forecast starts. The line is solid up to that label and takes `dash` (`'5 4'` by default) after it. The area past it is hatched, and the bars after it are lighter. `--tc-forecast-hatch`, `--tc-forecast-wash` and `--tc-forecast-bar-opacity` set how strong that is.

`threshold` colors the part of a line below a value, with its area and dots. A number takes `--tc-negative-color` (red); `{ value, color }` takes a color of your own.

```js
series: [
  { name: 'Revenue', values: revenue, dashFrom: '2026' },
  { name: 'Profit', values: profit, threshold: 0 },
  { name: 'Uptime', values: uptime, threshold: { value: 99.5, color: '#d63939' } },
]
```

Both work in line and area charts, and on the lines and areas over the bars of a bar chart. Bars take `dashFrom` but not `threshold`.

### Bar fills and tracks

`fill: 'gradient'` on a bar chart keeps the full color at the data end of each bar and fades it toward the base (`--tc-bar-gradient-start`, `--tc-bar-gradient-end`). `track: true` draws a track behind every bar, across the whole value axis, so each bar reads as a share of the plot (`--tc-bar-track-color`).

```js
new Chart('#el', { type: bar, data, track: true, y: { max: 100 } })
```

### Motion and emphasis

- **Entrance.** Lines are uncovered from the start side; `entrance: 'draw'` traces each one along its path instead, in line and area charts. Bars grow one after another: `--tc-stagger` is how long the last one waits, as a share of `--tc-duration` (`0.75` by default), and `0` grows them all at once. The segments of a stack come in one after another, from the baseline out.
- **Live data.** `points: 'pulse'` draws the last point of each line with a ring pulsing out of it. A sparkline has the same with `point: 'pulse'`.
- **Glow.** `glow: true` puts a soft glow of each line's color under it, in line and area charts (`--tc-line-glow-opacity`).
- **Legend focus.** Pointing at a legend entry, or reaching it with the keyboard, fades the other series to `--tc-fade-opacity` (`0.2` by default; `1` turns the fade off).

With `prefers-reduced-motion` nothing moves: no entrance and no pulsing ring.

### Maps

`map` draws the regions of a map file as SVG shapes and shades them by value. The shapes are projected when the map file is built, so no geo library ships to the browser, and the map file is an import of its own:

```ts
import { Chart, map } from '@tabler/charts'
import { world } from '@tabler/charts/maps/world'

new Chart('#visits', {
  type: map,
  map: world,
  data: { US: 100, DE: 80, PL: 54 },          // by ISO 3166-1 alpha-2 code
  markers: [
    { name: 'Warsaw', lat: 52.23, lng: 21.01 },
    { name: 'New York', lat: 40.71, lng: -74.01 },
  ],
  lines: [{ from: 'Warsaw', to: 'New York' }],
})
```

Regions take one hue from the empty shade to the full color (`--tc-heat-color` and `--tc-heat-empty`, as heatmap cells do), or a scale through `colors`. Countries too small for a shape are drawn as a dot when they have a value. `--tc-map-marker-color` and `--tc-map-line-color` color the markers and the lines. The `click` event gives the region code in `hit.region` (or the marker's name in `hit.marker`).

`zoom: true` lets the map be magnified with its buttons, the wheel, a double click, a pinch or the `+`, `-` and `0` keys, and dragged around with one finger or two; `zoom: { max: 16, wheel: false }` sets the limit and leaves the wheel to the page. An arrow key that reaches a region out of sight moves the map to it. The part in sight is the `view` option (`{ x, y, scale }` in the coordinates of the map file): zooming writes it, and you can set it to start on a part of the map, or `chart.update({ view: undefined })` to show all of it again. The view and the selection of the reader stay when you call `chart.setConfig()` again, until you give another value than the last time.

`select: 'single'` or `'multiple'` lets a click (or Enter on the region the keyboard is on) select regions; a click on a selected region takes it out. The codes are the `selected` option. When they change, the chart sends the `select` event, `{ selected, code }` (the codes now selected and the one that changed), and calls `onSelect(selected, code)` if the options have one. `.tc-region-selected` styles the outline.

For charts declared in markup or JSON, register the map under a name and pass that name: `addMap('world', world)`, then `map: 'world'`.

`world` is the countries of [Natural Earth](https://www.naturalearthdata.com/) (public domain) in the Miller projection, 27 kB gzipped. `pnpm generate:maps` rebuilds it.

### End labels

`endLabels: true` on a line or area chart names each line at its end: the series name and its last value beside the last point, past the edge of the plot, which leaves them room. Labels of lines that end close together are moved apart, and a thin line in the series color joins a moved label to its point. `endLabels: { format }` formats the values (the axis format by default) and `{ value: false }` writes the names only. `{ change: true }` adds how much each line changed from its first value to its last, such as `▲ 12%`, and `{ change: 'previous' }` counts from the value before the last. `--tc-up-color` and `--tc-negative-color` color the change. With them a chart often reads without its legend (`legend: false`). On the core, `import '@tabler/charts/end-labels'` enables them.

```js
new Chart('#el', { type: line, data, endLabels: true, legend: false })
```

### Icons beside names

`icon` on a series, slice or ring puts a small drawing (a logo, a flag) before its name in the legend, in the tooltip and in the names at the ends of the lines (`endLabels`, and every `bump` and `slope` chart). One color needs only the path data of the SVG, drawn in a 24 × 24 box in the color of the text; `{ viewBox, paths }` takes another box and paths with their own `fill`, `stroke` and `strokeWidth`.

```js
series: [
  { name: 'Atlas', values, icon: 'M12 2 22 20H2Z' },
  {
    name: 'Beacon',
    values: other,
    icon: { viewBox: '0 0 32 32', paths: [{ d: 'M0 0H32V32H0Z', fill: '#f59f00' }, { d: 'M8 8H24V24H8Z', fill: '#fff' }] },
  },
]
```

An icon is as high as a line of text (1.25em) and as wide as its box asks for, up to four times that. It is data, not markup: an SVG file goes in as the `d` of its paths, so an icon from user data cannot bring in scripts or requests, and `exportSVG()` keeps it. The name still says who it is, so screen readers skip the icon. Names written on other charts (slice labels, sankey nodes, treemap tiles, category axes) have no icons. Style them with `.tc-icon`. On the core, `import '@tabler/charts/icons'` enables them.

### Trend lines

`trend` on a series draws a line worked out from its values, over the series and in its color: thinner and dashed.

```js
series: [
  { name: 'Visitors', values, trend: 'linear' },
  { name: 'Sign-ups', values: signups, trend: { type: 'movingAverage', window: 7, name: '7-day average' } },
  { name: 'Orders', values: orders, trend: ['average', 'median'] },
]
```

| `type` | The line |
| --- | --- |
| `'linear'` | The straight line of best fit (least squares), from the first value to the last |
| `'movingAverage'` | The average of the last `window` values (7 by default) at each category, from the first one that has a whole window behind it |
| `'average'` | A level line at the average of the values |
| `'median'` | A level line at their median |

- A trend line is a type alone, a type with options, or a list of several. The options are `name`, `color`, `dash`, `width` and `class`; `window` is for a moving average.
- A line with a `name` has a row in the tooltip, under its series, and a column in the data table and in a CSV export, read with one decimal more than the values of the series. Without a name it is only drawn.
- It belongs to its series: it has no legend entry of its own, hides with the series and is highlighted with it.
- Missing values are skipped. A moving average over a window with gaps is the average of the values it has.
- The lines are worked out from all the values of the series, also when a `view` or a zoom shows a part of them and when `decimate` draws fewer points.
- They take no part in the scale of the value axis: a line of best fit that leaves the plot is cut at its edge.
- On a time axis (`x: { type: 'time' }`) a line of best fit follows the dates, so uneven gaps between them do not bend it. On a log axis it is drawn through every category and curves as the axis does.
- A series in a stack (`stacked`) gets no trend line, as its values are not where its marks are. Series on `y2` and lines over stacked bars do.
- Line, area and bar charts (also horizontal ones). In a `scatter` chart a series takes `trend: 'linear'`: the line of best fit through its points, from the lowest `x` to the highest, on value axes. The other types are not drawn there, and the line takes no `name`: the tooltip of a scatter chart reads the points.

Style them with `.tc-trend` (and `.tc-trend-linear`, `.tc-trend-moving-average`, `.tc-trend-average`, `.tc-trend-median`), or with `--tc-trend-width` (1.5px), `--tc-trend-dash` (`4 4`) and `--tc-trend-opacity` (0.8). Over bars and over the points of a scatter chart a line has a casing under it in the color of the surface (`.tc-trend-casing`), so it shows on marks of its own color.

The functions behind them are exported, for a caption, a tooltip or a server:

```js
import { average, linearRegression, median, movingAverage } from '@tabler/charts/trend'

linearRegression([[0, 1], [1, 3], [2, 5]]) // { slope: 2, intercept: 1, r2: 1 }
movingAverage([1, 2, 3, 4, 5], 3) // [null, null, 2, 3, 4]
average([1, 2, 6]) // 3
median([5, 1, 3]) // 3
```

On the core, `import '@tabler/charts/trend'` enables them.

### Slice labels

`labels: true` on a pie or donut names every slice beside the chart: the name and the slice's share, in a column on the side the slice is on, joined to it by a thin line. Labels of small neighboring slices are moved apart so none overlap, and the pie gets smaller to leave them room. `labels: { value: 'value' }` writes the values (in the chart's `format`) instead of the shares, `{ value: false }` the names alone. With them a chart reads without its legend (`legend: false`). A chart too narrow or too low for them is drawn without labels; when one side holds more slices than lines of text fit, the smallest go without. Style them with `.tc-slice-label-text`, `.tc-slice-label-name` and `.tc-slice-label-line`. On the core, `import '@tabler/charts/slice-labels'` enables them.

```js
new Chart('#el', { type: donut, data, labels: true, legend: false })
```

### Value labels

`valueLabels: true` writes the values on the marks: bars at their end (inside when there is no room outside), stacked segments and heatmap cells inside, slices their share, lines and scatters above their last point (`valueLabels: { points: 'all' }` for every point). Values take the axis format (`valueLabels: { format }` overrides it). `valueLabels: { badge: true }` puts each value in a pill of its series color. A label that does not fit its mark or the chart, or would cover another label or mark, is left out: labels never overlap. `valueLabels: { points: 'all', overMarks: true }` lets the label of a point lie over a bar when it has no free place, so a line keeps every label where it crosses the bars (labels still never cover each other). On the core, `import '@tabler/charts/value-labels'` enables them.

```js
new Chart('#el', { type: bar, data, valueLabels: true })
```

A series' own `valueLabels` overrides the chart's for that series: `true` labels it even when the chart option is off, `false` leaves it out. Each label carries the classes of its series (`tc-series tc-series-{n}`), for styling per series.

```js
const data = {
  labels,
  series: [
    { name: 'Revenue', values: revenue },
    { name: 'Per person', values: perPax, type: 'line', valueLabels: true },
  ],
}
new Chart('#el', { type: bar, data }) // only the line is labelled
```

The shares on the slices of a `pie` or `donut` are white with a dark halo in both themes. Over a palette of pale slices, set `--tc-slice-value-color` and `--tc-slice-value-halo`.

A chart type of your own gets labels from its hits like the built-in ones. Its `valueLabels` says what its marks are, when not bars or points (`{ marks: 'slice' }` for shares inside slices, `{ marks: 'cell' }` for values in the middle of cells), and where its number format is (`{ format: (options) => options.format }`). A hit item with a `box` is a bar, with its `x` and `y` at the end it grows to; `stacked: true` on the item makes it a segment of a stack, with its label in the middle.

Pointing at a legend entry fades every mark of another entry. A mark belongs to the entry in its color slot (`tc-series-{n}`). When the legend of your type lists something else, such as ranges of values, put the key of the entry on the mark (`data-entry`) and on its hit item (`entry`, for the value label). An empty key is a mark that several entries share: it never fades.

### Right to left

`rtl` mirrors line, area, bar, range bar, candlestick, scatter, heatmap, sparkline, sankey and percentage bar charts for right-to-left pages: the value axis on the right, categories from the right, flows running to the left, the arrow keys following the screen. The legend, the tooltip and the download menu follow the chart: they read right to left (the menu in the left corner) even on a left-to-right page.

`legend: { position: 'left' }` or `'right'` puts the legend beside the chart, its entries stacked, and the chart takes the remaining width (sides swap with `rtl`). `'auto'` puts it on the right when the chart keeps two thirds of the container that way and below it otherwise, so a card is not taller on a wide screen and not cramped on a phone; `'auto-left'` does the same on the left, clear of the download button. The legend's `data-position` says where it ended up, for styling.

```ts
// <html dir="rtl">
new Chart('#sales', {
  type: bar,
  rtl: 'auto', // follows the container's direction; `true` mirrors on any page (and in SSR)
  locale: 'ar-EG',
  data,
  // x: { reverse: false }, // keep the categories from the left
})
```

### Synced hover

Charts with the same `sync` group share the hover: the category under the pointer is highlighted in every chart of the group, with its crosshair and tooltip, and they clear together. Categories are matched by label (by time between charts with `x: { type: 'time' }`), so the charts need not have the same data; a chart without that label clears. Keyboard highlights stay in their own chart. On the core, add the `sync()` plugin.

```js
new Chart('#visitors', { type: line, data: visitors, sync: 'week' })
new Chart('#signups', { type: bar, data: signups, sync: 'week' })
```

### Zoom

`zoom: true` lets the reader zoom along the categories of line, area, bar and candlestick charts. The code comes with an import of its own, so charts that are never zoomed do not carry it; the chart tells you when the import is missing.

```js
import { Chart, line } from '@tabler/charts'
import '@tabler/charts/zoom'

const chart = new Chart('#traffic', { type: line, data, zoom: true })
```

| Input | What it does |
| --- | --- |
| Wheel, or a pinch | Zooms around the category under the pointer |
| Two fingers dragged together | Moves the range |
| Drag over the plot | Shows the range dragged over |
| Shift + drag, Shift + wheel, or a sideways wheel | Moves the range |
| Double click | Shows everything again |
| The buttons in the corner (`.tc-zoom`) | Zoom in, zoom out, reset |
| `+`, `-`, `0`, Shift + arrow (chart in focus) | Zoom in, zoom out, reset, move the range |

On a time axis a range that is dragged or scrolled keeps its length in time, so where the data has gaps it can hold fewer or more categories.

The range shown is the `view` option: the indexes of the first and last category, both included. Set it to start zoomed in or to zoom from your own controls, and read it from `chart.config.view` (it is `undefined` when everything is shown). The chart draws the categories of the view like any other data, so the value axis, stacks, the tooltip and the table follow the range, and `hit.index` in events counts from the start of the view (`hit.label` names the category).

```js
new Chart('#traffic', { type: line, data, zoom: true, view: { start: 90, end: 119 } })
chart.update({ view: { start: 0, end: 29 } })
chart.on('render', () => console.log(chart.config.view))
```

What the reader zoomed to stays when you call `chart.setConfig()` again, as the React, Vue and element wrappers do when an option changes, until you give another `view` than the last time. `chart.update({ view })` always wins, and `chart.update({ view: undefined })` shows everything. With new data, the range the reader chose stays on its labels (or on the end of the data, when it reached the end), and shows everything when its labels are gone; a `view` of yours stays on its indexes.

`zoom` also takes an object: `{ wheel: false }` leaves the wheel to the page, `{ controls: false }` hides the buttons, `{ min: 7 }` is the fewest categories a reader can zoom in to (2 by default), and `{ labels: { in, out, reset } }` names the buttons in another language. On the core, add the `zoom()` plugin.

#### Brush

`brush: true` (same import) turns a chart into an overview of all its data with a range marked on it. The reader drags the range to move it, drags one of its ends to resize it, drags elsewhere to draw a new one, and double clicks (or presses `0`) to mark everything; Shift with an arrow key moves the range by one category. A finger takes an end from up to 22 pixels beside it.

Charts in the same `sync` group show the range of the brush as their `view`, and a chart of the group that is zoomed moves the range of the brush. Categories are matched by label, so the charts need not have the same data. On time axes each end goes to the closest date, so a brush of months can drive a chart of days; a chart that has nothing of the range stays as it is.

```js
new Chart('#traffic', { type: line, data, sync: 'traffic', zoom: true })
const brush = new Chart('#traffic-range', {
  type: area,
  data,
  height: 96,
  tooltip: false,
  sync: 'traffic',
  brush: true,
  selection: { start: 90, end: 119 },
})
```

The range is the `selection` option, with the same shape as `view`: set it to start with a range, read it from `brush.config.selection` (`undefined` when everything is marked). What the reader marked stays like a zoom does. `brush: { min: 7 }` is the fewest categories a reader can mark (2 by default). The brush and the charts of its group leave more space around their plots, on top of their own `padding`, so that these start and end together, also when the value axis of the brush is hidden: each side takes the widest margin of the group. `brush: { align: false }` turns this off. A brush is not zoomed itself: `zoom` and `view` do nothing on it. Style the mark with `.tc-brush-selection` and `.tc-brush-handle`.

### Data from outside

Data, annotations and axis bounds often come from users, APIs or JSON and are not always what the types say. Charts take them as they are and never throw or draw `NaN` over them: a value that is not a finite number (`null`, `'42'`, `NaN`, `Infinity`, an object) is a gap, as are numbers too large to plot (beyond ±1e300); names become text; a color that is not a string falls back to the palette; series, slices, points or annotations that are not objects are left out. Numbers in strings are not parsed: convert them first if your API sends them.

An option that is `NaN` or infinite (a `radius`, a `startAngle`, a `width`, a side of `padding`…) counts as left out: its default applies.

## Options every chart takes

| Option | Default | |
| --- | --- | --- |
| `width`, `height` | container width, width / `aspectRatio` | `height: 'container'` follows the container's height |
| `aspectRatio` | `2` | |
| `title`, `description` | | Accessible name and description; without a title the name lists the series ("line chart: Revenue, Costs") |
| `locale` | runtime default | For `Intl` number and date formatting; set it for SSR |
| `rtl` | `false` | Mirror cartesian charts, heatmaps, sparklines and sankey diagrams for right-to-left pages: value axis on the right, categories from the right (`x: { reverse: false }` keeps those). Horizontal bars grow to the left. `'auto'` follows the container's `direction` |
| `fontSize` | `--tc-font-size` | Used to lay out labels; set it for SSR |
| `id` | generated | Prefix of ids inside the SVG; set it for SSR |
| `legend` | for 2+ entries | `false`, `true` or `{ position, withinHeight }`: `'top'`, `'bottom'`, `'left'`, `'right'` or `'auto'` (see below); `withinHeight: true` keeps the legend inside a `height` in pixels instead of adding to it |
| `tooltip` | `true` | `false`, or `{ theme, format, footer }`: `theme: 'light'` for a white tooltip instead of the dark one, `format` and `footer` for custom content |
| `crosshair` | `true` | `{ value: true }` also draws a line through the pointer, with the value under it on the value axis (line, area, bar and candlestick charts) |
| `activePoints` | `true` | The dot on every value of the hovered category; `false` leaves the crosshair and the tooltip |
| `table` | `true` | Hidden data table for screen readers; `'visible'` shows it |
| `keyboard` | `true` | Arrow keys walk the data; sparklines opt out |
| `animate` | `true` | Charts with more than 1000 elements skip transitions unless `true` |
| `patterns` | `'auto'` | Pattern fills: `true` always, `'auto'` in forced colors only, `false` never |
| `valueLabels` | `false` | Values on the marks: `true`, or `{ points: 'all', overMarks, badge, format }` (see below) |
| `sync` | | A group name: charts of the same group share the hover (see below) |
| `download` | | `true` adds a menu in the corner that saves the chart as a file (see below) |
| `shapes` | with `patterns: true` | A point shape per series in line, radar and scatter charts |
| `class` | | Extra classes on the `<svg>` |
| `plugins` | | Extra plugins |

## The `Chart` instance

```js
chart.update({ stacked: true })       // merge options, re-render in the next frame
chart.setConfig({ type: bar, data })  // replace every option: the ones left out go back to defaults
                                      // (what the reader zoomed to, marked, selected or hid stays)
chart.setData(data)
chart.toggleSeries('Costs')           // by key, name or index
chart.highlightIndex(2)               // as keyboard navigation does
chart.highlightLabel('Mar')           // by label; out of view, it shows once the chart has it
chart.clearHighlight()
chart.resize()
chart.destroy()                       // chart.destroyed is true from now on

const off = chart.on('hover', ({ hit }) => {}) // also: click, legend-toggle, render, select
```

`chartEvents` lists the event names, for code that passes all of them on (as the adapters do).

Updates are batched into one animation frame for every chart on the page. `flush()` runs them right away (useful in tests).

An element holds one chart: a new `Chart` on it replaces the one already there. Call `destroy()` when the chart goes away (the React, Vue, element and data API wrappers do it for you). A container taken out of the page without it is still let go, and if you put the same container back, call `chart.resize()` so it follows its size again.

## Theming

Everything visual is CSS. The stylesheet defines tokens on `:root` (light and dark), and every element has semantic classes:

```css
.revenue-chart {
  --tc-color-1: oklch(60% 0.2 250);  /* palette slots --tc-color-1 … 8 */
  --tc-stroke-width: 3px;
  --tc-font-size: 13px;
}
.revenue-chart .tc-series-2 .tc-line { stroke-dasharray: 4 4; }
```

Tokens include `--tc-color-1` … `--tc-color-8`, `--tc-surface`, `--tc-text-color`, `--tc-text-muted`, `--tc-grid-color`, `--tc-baseline-color`, `--tc-font-family`, `--tc-font-size`, `--tc-stroke-width`, `--tc-area-opacity`, `--tc-duration`, `--tc-easing` and the `--tc-tooltip-*` set (`-bg`, `-color`, `-muted`, `-border`, `-shadow`, `-radius`, and `--tc-tooltip-light-*` for the white variant).

On a [Tabler](https://tabler.io) page the colors come from the theme: each color token reads the matching `--tblr-*` variable first (series 1–5 are Tabler's chart palette, `--tblr-chart-1` … `--tblr-chart-5`: primary, green, azure, purple and orange, so an app that overrides the palette recolors every chart; series 6–8 are Tabler's cyan, indigo and red; a Tabler without the chart palette gives primary, orange, teal, yellow and pink for series 1–5; the surface is `--tblr-bg-surface`, text and borders, radius, shadow and font follow too) and falls back to the chart's own palette when the variable is not defined. Tabler switches its variables for dark mode itself; without Tabler the fallbacks have their own dark values.

Colors given in data (`series.color`, slice, ring, heatmap and annotation colors, `series.dash`) may come from users: any CSS color works, `var(--…)` and `color-mix()` included, but a value that could inject CSS (a `;`, quotes, `url()` and the like) is ignored and the palette color stays.

Dark mode follows `prefers-color-scheme`, and `data-theme="dark"` / `"light"` on any ancestor overrides it. `prefers-reduced-motion` turns animations off, and forced colors (Windows High Contrast) are supported.

## Server-side rendering

```js
import { chartToString, line } from '@tabler/charts'

const svg = chartToString(
  { type: line, data, id: 'sales', locale: 'en-US', fontSize: 12 },
  { width: 600, height: 300 },
)
```

`chartToString()` gives the SVG alone, for a page without JavaScript or a file. For a chart that the browser takes over, `renderContainer()` gives all that goes into its container, so the page does not jump when it does: the legend, the SVG and a visible table.

```js
import { line, renderContainer } from '@tabler/charts'

const { html, attributes } = renderContainer({ type: line, data, id: 'sales', locale: 'en-US', fontSize: 12 })
```

Put `html` in the container and `attributes` on it (a legend beside the chart needs one). A `Chart` created on the same element later takes the markup over node by node (with `@tabler/charts`, or `@tabler/charts/hydrate` on the core). Set `id`, `locale` and `fontSize` explicitly so the server and browser layouts match. The React and Vue adapters do all of this for you.

The server does not know the width of the container. The chart scales to it, and its labels with it, until the browser lays it out; pass the size as the second argument (`{ width: 900 }`) when you know it. A legend with `position: 'auto'` starts below the chart.

## Content Security Policy

Charts work under a strict CSP (`style-src 'self'`, no `'unsafe-inline'`): the browser renderer sets styles through the CSSOM, which such a policy allows, and injects no `<style>` elements. Server-rendered markup is the exception: the browser blocks (and reports) its style attributes as it parses the page, and hydration then sets them again, so the chart still ends up right. The React and Vue components always start from that markup. To keep the reports out, allow style attributes only: `style-src 'self'; style-src-attr 'unsafe-inline'`.

## Export

```js
import { downloadChart, exportCSV, exportImage, exportSVG } from '@tabler/charts'

const svg = exportSVG(chart)                          // standalone SVG string
const png = await exportImage(chart, { scale: 3 })    // Blob; also image/jpeg, image/webp
const csv = exportCSV(chart)                          // the data as CSV text
await downloadChart(chart, { format: 'svg' })         // saves "<title>.svg" (or 'csv', 'png' …)
```

The export copies the computed styles into the SVG, so CSS theming comes along. It also draws the legend in, leaves hover marks out and paints the surface color behind the chart (`background: false` for none).

Or let the chart offer it: `download: true` puts a small menu button in the chart's corner (`.tc-download`) with PNG and SVG. A list picks the formats, an object also sets the file name and the export options:

```js
new Chart('#sales', { type: line, data, download: true })
new Chart('#sales', { type: line, data, download: ['png', 'svg', 'jpeg', 'webp', 'csv'] })
new Chart('#sales', { type: line, data, download: { formats: ['svg'], filename: 'sales', background: false, scale: 3 } })
```

`'csv'` saves the data instead of a picture: one row per category and one column per visible series, as in the chart's data table but with every row. Values are plain, ready to calculate with: numbers without their format, dates in ISO 8601 on the clock of the chart, gaps empty. Shares stay text ("12.5%"), and a chart type of your own gives the text of its `table()`, unless that reads `context.plain`. `delimiter: ';'` changes the separator, and text that a spreadsheet would run as a formula is prefixed with `'`. `exportCSV()` takes the chart itself, not its element.

The menu is a `download()` plugin (in the default `Chart`; install it yourself on the core). The saving comes from `import '@tabler/charts/export'`, so charts without a download menu never carry the export code; the chart tells you when the import is missing.

## Accessibility

- **Name and description:** every chart is a `role="img"` with an accessible name and, with `description`, a description.
- **Data table:** a data table is there for screen readers; it is visually hidden unless `table: 'visible'`.
- **Keyboard:** Left and Right walk the categories, Up and Down the series, Home and End jump to the ends, and Escape clears the highlight. The tooltip follows. Keys held with Ctrl, Cmd or Alt stay with the browser.
- **Palette:** the default palette is checked for colorblind separation, and the legend gives every series a name, never color alone.
- **Point shapes:** with `shapes: true` (and with `patterns: true`), the points of line, radar and scatter charts and the active points of the hover take a shape per series (circle, square, triangle, diamond, triangle down, plus, cross, star), and so do the legend and tooltip swatches. On the core, `import '@tabler/charts/point-shapes'` enables them.
- **Patterns:** with `patterns: true`, bars, areas, slices, rings, bubbles, tiles and seats wear a pattern of their color slot (diagonal lines, dots, hatching, grid…) and lines a dash, so series do not depend on color at all (color vision deficiency, grayscale print). The legend and tooltip swatches match, and exports keep them. Heatmap, calendar and sankey charts keep their plain colors, in the legend too. By default (`'auto'`) they appear only in forced colors (Windows High Contrast), where the colors are gone. `--tc-pattern-color` sets the color of the lines and dots (the surface by default). On the core, `import '@tabler/charts/patterns'` enables them.

## License

MIT
