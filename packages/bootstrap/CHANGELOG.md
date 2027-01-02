# @tabler/charts-bootstrap

## 0.7.1

### Patch Changes

- 0fd7add: Fixed the tooltip on Tabler pages: it takes the theme's tooltip colors in both color modes, and the series names are readable in dark mode
- @tabler/charts@0.7.1

## 0.7.0

### Minor Changes

- 7811166: Added `bump` chart type: series ranked at each label, a line through the ranks of each; `BumpChart` in React and Vue.
- 7811166: Added `slope` chart type: a line per series between two moments, named at its end; `SlopeChart` in React and Vue.
- 7811166: Added `waffle` chart type: parts of a whole as cells, one per percent or per `unit`; `WaffleChart` in React and Vue.

### Patch Changes

- Updated dependencies [7811166]
- Updated dependencies [ca2b23e]
- Updated dependencies [38b79cd]
- Updated dependencies [f5acbb3]
- Updated dependencies [f90922f]
- Updated dependencies [7c7370b]
- Updated dependencies [7811166]
- Updated dependencies [2fe4672]
- Updated dependencies [7811166]
  - @tabler/charts@0.7.0

## 0.6.0

### Minor Changes

- 983e23e: Added `boxplot` chart type: a box, whiskers and outliers for the values of each group; `BoxplotChart` in React and Vue.
- 983e23e: Added `histogram` chart type: values sorted into bins, two groups back to back as a pyramid; `HistogramChart` in React and Vue.
- 04e8788: Added the `select` chart event of a `map`, also sent as `tc-select` by `<tabler-chart>` and the Bootstrap data API.
- 983e23e: Added `radialBar` chart type: bars around a center, all on one scale; `RadialBarChart` in React and Vue.
- 983e23e: Added `waterfall` chart type: bars that go up and down from a running total; `WaterfallChart` in React and Vue.

### Patch Changes

- Updated dependencies [983e23e]
- Updated dependencies [628f18b]
- Updated dependencies [018939d]
- Updated dependencies [d971298]
- Updated dependencies [018939d]
- Updated dependencies [723638e]
- Updated dependencies [606cb99]
- Updated dependencies [c8bf8fb]
- Updated dependencies [728457d]
- Updated dependencies [a9cdd0f]
- Updated dependencies [00c144a]
- Updated dependencies [c8bf8fb]
- Updated dependencies [0edebed]
- Updated dependencies [45716f8]
- Updated dependencies [145f87f]
- Updated dependencies [065412b]
- Updated dependencies [d971298]
- Updated dependencies [06335de]
- Updated dependencies [8766228]
- Updated dependencies [8766228]
- Updated dependencies [018939d]
- Updated dependencies [018939d]
- Updated dependencies [018939d]
- Updated dependencies [723638e]
- Updated dependencies [c8bf8fb]
- Updated dependencies [5488d4a]
- Updated dependencies [8541fb4]
- Updated dependencies [018939d]
- Updated dependencies [628f18b]
- Updated dependencies [8d61f2d]
- Updated dependencies [e7b8408]
- Updated dependencies [70b2fda]
- Updated dependencies [983e23e]
- Updated dependencies [065412b]
- Updated dependencies [04e8788]
- Updated dependencies [8e856d0]
- Updated dependencies [983e23e]
- Updated dependencies [5be4dd4]
- Updated dependencies [86847a1]
- Updated dependencies [8923bb0]
- Updated dependencies [d971298]
- Updated dependencies [83fb33b]
- Updated dependencies [983e23e]
- Updated dependencies [3a9fccf]
  - @tabler/charts@0.6.0

## 0.5.0

### Minor Changes

- 9ea146a: Added `bullet` chart type: a value as a bar on its track, with a line for its target; `BulletChart` in React and Vue.
- f4d6bfe: Added `'auto-left'` to `legend.position`: as `'auto'`, with the legend on the left of the chart.

### Patch Changes

- 8212583: Fixed `init()` and `getChart()` returning a chart that was already destroyed.
- 3a044f2: Fixed the first `render` event not reaching listeners, and the zoom of a `map` missing after a change of `type`.
- e722fbb: Fixed `data-tc-value-labels="all"` labeling only the last point, and broken values like `data-tc-width="abc"` reaching the chart.
- e66567d: Fixed options written without a value, such as `stacked`, being ignored in Vue, and empty text options read as `true`.
- Updated dependencies [e6bbc66]
- Updated dependencies [7b76428]
- Updated dependencies [813e343]
- Updated dependencies [a4c155a]
- Updated dependencies [c03efb8]
- Updated dependencies [1d74027]
- Updated dependencies [b96f3e2]
- Updated dependencies [ef3414c]
- Updated dependencies [153c143]
- Updated dependencies [153c143]
- Updated dependencies [9ea146a]
- Updated dependencies [8212583]
- Updated dependencies [b32a829]
- Updated dependencies [fcfa375]
- Updated dependencies [8212583]
- Updated dependencies [8212583]
- Updated dependencies [3a044f2]
- Updated dependencies [5a40c12]
- Updated dependencies [c12c1a0]
- Updated dependencies [0142126]
- Updated dependencies [2883da1]
- Updated dependencies [eab3c64]
- Updated dependencies [a4c155a]
- Updated dependencies [eab3c64]
- Updated dependencies [6362f6a]
- Updated dependencies [60dce44]
- Updated dependencies [1d74027]
- Updated dependencies [5c41656]
- Updated dependencies [5a49d41]
- Updated dependencies [ad115fa]
- Updated dependencies [414edfe]
- Updated dependencies [c096ffd]
- Updated dependencies [8212583]
- Updated dependencies [b32a829]
- Updated dependencies [266ef1a]
- Updated dependencies [266ef1a]
- Updated dependencies [e0766b3]
- Updated dependencies [bc1b8c0]
- Updated dependencies [4ae8bde]
- Updated dependencies [f4d6bfe]
- Updated dependencies [f4d6bfe]
- Updated dependencies [f4d6bfe]
- Updated dependencies [8212583]
- Updated dependencies [57a9068]
- Updated dependencies [5a49d41]
- Updated dependencies [b96f3e2]
- Updated dependencies [c03efb8]
- Updated dependencies [6362f6a]
- Updated dependencies [b32a829]
- Updated dependencies [eab3c64]
- Updated dependencies [9add6a7]
- Updated dependencies [844dab6]
- Updated dependencies [4ae8bde]
- Updated dependencies [c85c036]
- Updated dependencies [c85c036]
- Updated dependencies [c12c1a0]
- Updated dependencies [2883da1]
- Updated dependencies [b32a829]
- Updated dependencies [2663e7a]
- Updated dependencies [2663e7a]
- Updated dependencies [2c02596]
- Updated dependencies [2c02596]
- Updated dependencies [b32a829]
- Updated dependencies [2df966a]
- Updated dependencies [57a9068]
- Updated dependencies [0142126]
- Updated dependencies [f4d6bfe]
- Updated dependencies [b32a829]
- Updated dependencies [b32a829]
- Updated dependencies [b32a829]
- Updated dependencies [57a9068]
- Updated dependencies [c03efb8]
- Updated dependencies [b32a829]
- Updated dependencies [8212583]
- Updated dependencies [a5dacb1]
- Updated dependencies [813e343]
- Updated dependencies [a5dacb1]
- Updated dependencies [a5dacb1]
- Updated dependencies [4ae8bde]
- Updated dependencies [b32a829]
- Updated dependencies [8212583]
- Updated dependencies [83b00d9]
- Updated dependencies [bc1b8c0]
  - @tabler/charts@0.5.0

## 0.4.0

### Minor Changes

- cdec6ec: Added `brush` and `selection` options: a chart whose marked range is the `view` of the charts in its `sync` group.
- 620f1c1: Added `zoom` and `view` options to `line`, `area`, `bar` and `candlestick` charts, enabled by `@tabler/charts/zoom`.
- 7e4f979: Three additions for charts that carry a forecast and read without a legend:
  
  - `series.dashFrom` (line and area charts) dashes a line only from a label on: solid before it, `dash` (`'5 4'` by default) after.
  - `endLabels` (line and area charts) names each line at its end, with its last value, beside the plot; labels of lines that end close together are moved apart and joined to their points. On the core it needs `@tabler/charts/end-labels`.
  - An annotation with both a single `x` and a single `y` is now a point: a dot at that category and value, with its label beside it. Before, such an annotation drew the line at `y` and ignored `x`.
- b656e49: `labels: true` on pie and donut charts names every slice beside the chart, with its share, in a column on the side the slice is on; a thin line joins each label to its slice. Labels of small neighboring slices are moved apart so none overlap, and the pie gets smaller to leave them room. `labels: { value: 'value' }` writes the values instead of the shares, `{ value: false }` the names alone. A chart too small for the labels is drawn without them. On the core it needs `@tabler/charts/slice-labels`.
- d531942: `x.rotate: true` turns the category labels below a line, area or vertical bar chart 90°, reading bottom to top, so that a chart with many or long categories keeps a label on every one instead of dropping some. The plot leaves room for the longest label. It does nothing on a time axis or in horizontal bars.
- dc6d1e1: Updated series colors 1–5 to read the `--tblr-chart-1` … `--tblr-chart-5` palette on a Tabler page; series 6 is `--tblr-cyan`.

### Patch Changes

- 3bd162e: Fixed the `TablerCharts` global missing in the first `tc-render` event of the CDN script loaded with `defer` or `async`.
- 89c6a53: Fixed the CDN script `tabler-charts-bootstrap.min.js` ignoring the Tabler theme and dark mode on a Tabler page.
- Updated dependencies [7c335b9]
- Updated dependencies [7c335b9]
- Updated dependencies [cdec6ec]
- Updated dependencies [620f1c1]
- Updated dependencies [7c335b9]
- Updated dependencies [05aecd6]
- Updated dependencies [21c0571]
- Updated dependencies [7e4f979]
- Updated dependencies [7c335b9]
- Updated dependencies [b656e49]
- Updated dependencies [1a214e2]
- Updated dependencies [7394238]
- Updated dependencies [d531942]
- Updated dependencies [0600361]
- Updated dependencies [dc6d1e1]
- Updated dependencies [f6da46d]
- Updated dependencies [fc3a77e]
  - @tabler/charts@0.4.0

## 0.3.0

### Minor Changes

- 0f5373f: Added `calendar` chart type that shows one value per day as a grid of weeks.
- 3c7ce79: Added `funnel` chart type that shows how many get from each stage of a process to the next.
- 9437acd: Added `legend.position` `'left'`, `'right'` and `'auto'`: the legend sits beside the chart with its entries stacked, and the chart takes the remaining width (sides swap in `rtl`). `'auto'` puts it on the right when the chart keeps two thirds of the container, and below it otherwise. Exports draw it where the page shows it, and `data-tc-legend` takes the new positions.
- ca83f3e: Added `map` chart type that shades the regions of a map by value, with markers, lines, zoom and region selection, and the `world` map in `@tabler/charts/maps/world`.

### Patch Changes

- Updated dependencies [67c0307]
- Updated dependencies [0f5373f]
- Updated dependencies [f818a64]
- Updated dependencies [f6a94b1]
- Updated dependencies [3c7ce79]
- Updated dependencies [47d6eb4]
- Updated dependencies [9437acd]
- Updated dependencies [ca83f3e]
- Updated dependencies [a07f7dd]
- Updated dependencies [48178cb]
- Updated dependencies [5f117d0]
- Updated dependencies [60448d5]
- Updated dependencies [2d57d21]
  - @tabler/charts@0.3.0

## 0.2.0

### Minor Changes

- d664260: Added `percentageBar` chart type that shows parts of a whole as segments of one horizontal bar.
- fc08c1c: Added `treemap` chart type that shows parts of a whole as tiles, with `children` entries for groups.

### Patch Changes

- Updated dependencies [d664260]
- Updated dependencies [c7de5e8]
- Updated dependencies [4d22484]
- Updated dependencies [e8c4b2a]
- Updated dependencies [fc08c1c]
  - @tabler/charts@0.2.0

## 0.1.0

### Minor Changes

- 30ca18c: Tooltips are dark by default: a dark box with light text, in light and dark mode alike, reading Tabler's `--tblr-dark` (or `--tblr-tooltip-bg` in the Bootstrap preset) when present. The previous white tooltip is back with `tooltip: { theme: 'light' }`, `tooltip="light"` on the element and `data-tc-tooltip="light"` in the data API. New `--tc-tooltip-light-*` tokens tune the light variant, `--tc-tooltip-muted` the secondary text; the download menu no longer shares the tooltip colors.
- fff1c36: New `parliament` chart: election results as a hemicycle, a dot per seat on concentric benches, each party a wedge of them in data order from the left, with the number of seats in the middle. Options `total` (vacant seats), `rows`, `angle` (`360` for a full ring), `startAngle`, `innerRadius`, `gap`, `format`, `center` and `padding`; entry `@tabler/charts/parliament`, `ParliamentChart` in React and Vue, type `parliament` in the element and the data API.

### Patch Changes

- Updated dependencies [30ca18c]
- Updated dependencies [fff1c36]
  - @tabler/charts@0.1.0
