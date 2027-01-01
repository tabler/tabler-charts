# @tabler/charts

## 0.7.1

No changes in this release.

## 0.7.0

### Minor Changes

- 7811166: Added `bump` chart type: series ranked at each label, a line through the ranks of each; `BumpChart` in React and Vue.
- 38b79cd: Added `icon` option on series, slices and rings: a small SVG drawing before the name in the legend, tooltip and end labels.
- f5acbb3: Added `maxSize`, the largest diameter in pixels, to `pie`, `donut`, `gauge`, `radialBar`, `radar` and `parliament`.
- f90922f: Added `image` to `scatter` points (flags, logos; sized by `imageSize`) and `pointLabels`, which writes the labels beside the points.
- 7c7370b: Added `quadrants` to `scatter`: two lines crossing at a value of each axis, with labels at their ends.
- 7811166: Added `slope` chart type: a line per series between two moments, named at its end; `SlopeChart` in React and Vue.
- 7811166: Added `waffle` chart type: parts of a whole as cells, one per percent or per `unit`; `WaffleChart` in React and Vue.
- 7461eb1: Updated the default `groupPadding` of the `bar` chart from `0.3` to `0.5`, for more space between bars.

### Patch Changes

- ca2b23e: Updated `line` and `area` charts without axes and points to fill the full width of the chart.
- 2fe4672: Fixed the entrance of `stacked` bars: segments now grow one after another from the baseline, not all at once.

## 0.6.0

### Minor Changes

- 983e23e: Added `boxplot` chart type: a box, whiskers and outliers for the values of each group; `BoxplotChart` in React and Vue.
- 628f18b: Added `colors: 'diverging'` to the `heatmap` and `map` charts, as in `calendar`: two hues around zero.
- 8d61f2d: Added `x.position: 'top'` to the `heatmap` chart: column labels above the grid.
- e7b8408: Added `levels` and `scale` to the `heatmap` chart, as in `calendar`: shades in steps, and a "Less … More" scale with one swatch per shade below the grid.
- 70b2fda: Added `outlines` to the `heatmap` chart: a line around a block of cells, to point out the busiest or the quietest hours.
- 983e23e: Added `histogram` chart type: values sorted into bins, two groups back to back as a pyramid; `HistogramChart` in React and Vue.
- 04e8788: Added the `select` chart event of a `map`, also sent as `tc-select` by `<tabler-chart>` and the Bootstrap data API.
- 8e856d0: Added `colors` to chart types and `tc-colors-value`, `tc-colors-flow` classes on the `<svg>`; deprecated `valueLabels.scaled`.
- 983e23e: Added `radialBar` chart type: bars around a center, all on one scale; `RadialBarChart` in React and Vue.
- 5be4dd4: Added `renderContainer()` that renders the legend, chart and visible table of a container on the server.
- 8923bb0: Added `trend` on a series: a line of best fit, moving average, average or median in `line`, `area`, `bar` and `scatter` charts.
- 983e23e: Added `waterfall` chart type: bars that go up and down from a running total; `WaterfallChart` in React and Vue.
- 3a9fccf: Added `windowed` to chart types, so `zoom` and `brush` follow the type and not its name, as a map's `select` does.

### Patch Changes

- 018939d: Fixed the `brush` handles losing their round corners in an exported chart.
- d971298: Fixed the ends of a `brush` being too narrow for a finger, and hard to take on a small range.
- 018939d: Fixed days of the `calendar` written a day early west of UTC with `dateFormat`, `x.format` or `y.format`.
- 723638e: Fixed days out of the range of a `calendar` (`from`, `to`, `weeks`) changing its shades and filling its table.
- 606cb99: Fixed axes, crosshair values and value labels with `notation: 'compact'` writing the same text for different values.
- c8bf8fb: Fixed `sparkline` and `sankey` ignoring `--tc-stroke-width` and `--tc-area-opacity` set on a container or `:root`.
- 728457d: Fixed `Date` labels shown as raw text in `line`, `area`, `bar`, `radar`, `heatmap` and `candlestick` charts.
- a9cdd0f: Fixed `exportSVG()` and `exportImage()` failing on pulsing points and map `lines`, and saving arcs halfway through an update.
- 00c144a: Fixed `exportSVG()` colors in dark themes and outside browsers, `endLabels` text styles, and long legend names cut off.
- c8bf8fb: Fixed the tooltip of a `gauge` with `angle` below 360 showing over its open side.
- 0edebed: Fixed `brush` and `zoom` in a `sync` group showing the wrong range when the charts do not have the same labels.
- 45716f8: Fixed chart width on the first render next to a `legend` on the right with long names.
- 145f87f: Fixed pointing at a legend entry fading the wrong marks in the `sankey`, `heatmap` with `ranges` and `calendar` charts.
- 065412b: Fixed the outline and tooltip of a magnified `map` reaching past the part of the map in view.
- d971298: Fixed a `map` with `zoom` stopping the page from scrolling when the wheel cannot zoom it further.
- 06335de: Fixed `patterns` missing on `percentage-bar`, `treemap`, `parliament` and `bullet` marks, and swatches changing on hover.
- 8766228: Fixed `pie` slices collapsing with a large `cornerRadius`, and thin `donut` slices cut at their corners.
- 8766228: Fixed the `stem` of an annotation running away from the axis on right-to-left horizontal bars and `rangeBar` charts.
- 018939d: Fixed `sankey` diagrams with a cycle leaving most of the plot empty.
- 018939d: Fixed `hidden` on `sankey` nodes without a color or that share the color of another node.
- 018939d: Fixed `scatter` hover on a bubble over a larger one, and near the edge of dots with a large `radius`.
- 723638e: Fixed `scatter` points that name none of the `labels` changing the bubble sizes and filling the table.
- c8bf8fb: Fixed `sparkline` tooltips showing `Date` labels as raw text instead of a formatted date.
- 5488d4a: Fixed the range of a `brush` or `zoom` drifting from the pointer on a time axis with uneven dates.
- 8541fb4: Fixed pattern fills on a `treemap` shaded by value, and `map` swatches losing their color in forced colors.
- 018939d: Fixed `valueLabels` on `sankey`, which wrote node values twice, and on `map`, which labeled one region only.
- 628f18b: Fixed `heatmap`, `calendar` and `treemap` drawing wrong colors when `colors` holds values that are not text.
- 065412b: Updated the arrow keys on a `map` with `zoom` to bring the region they reach into view.
- 86847a1: Fixed a click on a format in the `download` menu doing nothing in Safari.
- d971298: Fixed two fingers dragged together not moving a chart with `zoom` or a magnified `map`.
- 83fb33b: Fixed `valueLabels` of a chart type getting the options instead of the chart model from `prepare()`.

## 0.5.0

### Minor Changes

- e6bbc66: Added `callout` to point annotations: the label in a box set off from the point, with a line leading back to it.
- 813e343: Added `stem` and `badge` options to point annotations, with `--tc-annotation-line-color` for stems and rings.
- 1d74027: Added `fill: 'gradient'` option to `bar` charts, set by `--tc-bar-gradient-start` and `--tc-bar-gradient-end`.
- b96f3e2: Added `track` to `bar` charts: a track behind every bar across the whole value axis.
- 9ea146a: Added `bullet` chart type: a value as a bar on its track, with a line for its target; `BulletChart` in React and Vue.
- 8212583: Added `chart.destroyed`, which tells whether `destroy()` was called.
- 2883da1: Added counting up of the total in `donut` and the share in `gauge` as they come in and on new data.
- 1d74027: Added `endLabels.change` option that writes the change of each line, like `▲ 12%`, beside its last value.
- 5a49d41: Added a forecast look past `series.dashFrom`: a hatched area in `area` charts and lighter bars in `bar` charts.
- 266ef1a: Added `highlightLabel()` to `Chart`, which highlights a category by its label.
- f4d6bfe: Added `'auto-left'` to `legend.position`: as `'auto'`, with the legend on the left of the chart.
- 57a9068: Added legend hover and keyboard focus that fades the other series, set by `--tc-fade-opacity`.
- 5a49d41: Added `entrance: 'draw'` to `line` and `area` charts: each line traces itself like a pen as the chart comes in.
- b96f3e2: Added `glow` to `line` and `area` charts: a soft glow of each line's color under it.
- c03efb8: Added `dashFrom` and `threshold` to the series of a `bar` chart that are drawn as lines or areas.
- 844dab6: Added `prefix` and `suffix` to number formats, for text around the number such as `12K` or `$12 / mo`.
- c85c036: Added `plain` to the context of `table()` in custom chart types, set when the table is for a CSV file.
- 2883da1: Added `points: 'pulse'` to `line` and `area` charts and `point: 'pulse'` to `sparkline`: a ring pulsing out of the last point.
- 2663e7a: Added `--tc-radar-ring-fill` to shade the rings of the `radar` grid.
- 2663e7a: Added `fill` and `points` to `radar` series, and legend entries drawn as lines in the style of each series.
- 57a9068: Added `threshold` option to `line` and `area` series that colors values below it in red or a given color.
- f4d6bfe: Updated value labels on `pie` and `donut` slices to white, set by `--tc-slice-value-color` and `--tc-slice-value-halo`.
- 57a9068: Added staggered entrance to `bar` charts, set by `--tc-stagger`, and dots that appear as the line draws in.
- 813e343: Added `valueLabels: { badge: true }` to show each value in a pill of its series color.

### Patch Changes

- 7b76428: Updated `annotations` to put the label of a line that crosses the plot above it, off the bars, with room in the top margin.
- a4c155a: Fixed `annotations` missing on `bar` and `candlestick` time axes for a `Date` among text labels, or a day without data.
- c03efb8: Fixed an area in a `bar` chart covering the lines of series before it.
- ef3414c: Fixed charts in focus blocking browser shortcuts with Ctrl, Cmd or Alt, such as page zoom and `Alt` + `ArrowLeft` to go back.
- 153c143: Fixed a `brush` writing its alignment into the `padding` option; plugins can add space with a `margin()` hook.
- 153c143: Fixed a `brush` and its charts jumping out of line for a frame on a first render, new data or `setConfig()`.
- 8212583: Fixed `valueLabels` in a `calendar` with several series showing the first series, not the sum of the day.
- b32a829: Fixed `highlightIndex()` pointing at a hidden series in `calendar` charts.
- fcfa375: Fixed keys and zoom of `candlestick` running the wrong way with `rtl`, and `brush` without its import not throwing an error.
- 8212583: Fixed a chart placed inside the container of another one taking its tooltip, `hover` and `click`.
- 3a044f2: Fixed the first `render` event not reaching listeners, and the zoom of a `map` missing after a change of `type`.
- 5a40c12: Fixed side legends and tooltips losing their place when the page sets the `class` of a chart's element.
- c12c1a0: Fixed the tooltip losing its place when the `download` option is turned off and `download()` comes before `tooltip()`.
- 0142126: Fixed the number in the middle of a `gauge` or `donut` showing its new value for a moment before counting to it.
- eab3c64: Updated dates in `exportCSV()` to be on the clock of the chart: local time, or UTC with `utc`, and days without a time.
- a4c155a: Fixed `dashFrom` and `highlightLabel()` not finding a date written another way than the labels on a time axis.
- eab3c64: Fixed dates without a time zone, such as `'2026-01-01'`, showing as the day before in some time zones, with or without `utc`.
- 6362f6a: Fixed compact formats rounding values to `25K`, not `24.8K`, in tooltips and tables of `pie`, `heatmap` and ten more types.
- 60dce44: Fixed the first column label of `heatmap`, and the lowest value label of `scatter` without an x axis, going past the chart.
- 5c41656: Fixed exported legends of charts with `shapes`: entries keep their marker shape instead of turning into circles.
- ad115fa: Fixed `dashFrom` forecasts looking like actual figures, and the other way round, when zoomed past their label.
- 414edfe: Fixed value labels and `seriesIndex` in the events of a `heatmap` with hidden rows.
- c096ffd: Fixed a new `hidden` of a series being ignored once the reader had toggled that series in the legend.
- 8212583: Fixed `valueLabels` of a `heatmap` staying on cells whose `ranges` entry is hidden from the legend.
- b32a829: Fixed axes of `line`, `area`, `bar`, `scatter` and `radar` charts jumping to 0–1 with every series hidden.
- 266ef1a: Fixed highlights moving to another category on zoom, new data or a hidden slice, and `sync` tooltips lost or left behind.
- e0766b3: Updated hover to stop over your own HTML laid on a chart; set `pointer-events: none` on it to let the pointer through.
- bc1b8c0: Fixed `view`, `selection` and `selected` losing what the reader chose when `setConfig()` or a framework wrapper runs again.
- 4ae8bde: Fixed missing `valueLabels` on bars cut by `y.min` or `y.max`; hit items out of sight have `outside: true`.
- f4d6bfe: Updated the legend beside a chart to take up to a third of the width before its names wrap.
- f4d6bfe: Fixed `.tc-legend` swatches starting 4px inside the edge of the chart.
- 8212583: Fixed a narrow chart with an `'auto-left'` legend losing the keyboard focus of the legend on every render.
- 6362f6a: Fixed tooltips showing a dash, as for a missing value, for a zero on a `scale: 'log'` axis.
- b32a829: Fixed `map` charts leaving room for a scale when no value has a region.
- eab3c64: Fixed `sync`, `brush` and `highlightLabel()` not matching the same date on time axes when one is text and the other a `Date`.
- 9add6a7: Fixed the height of `bullet`, `percentageBar`, `calendar` and `map` charts after `update()` and on the server.
- 4ae8bde: Fixed `crosshair: { value: true }` showing a fraction instead of a percentage with `stacked: 'percent'`.
- c85c036: Updated `exportCSV()` to write plain numbers and ISO dates for every chart type, also right after `setData()`.
- c12c1a0: Fixed the `zoom` buttons highlighting the category under them and firing the `click` event of the chart.
- b32a829: Fixed the `threshold` color of `points: 'pulse'` with `connectNulls`.
- 2c02596: Fixed `range-bar` tooltips and value labels of ranges cut by `x.min` or `x.max`: they now stay inside the plot.
- 2c02596: Fixed `range-bar` value labels on a reversed axis: they now stand at the end of the range.
- b32a829: Fixed `candlestick` bodies drawn 1 pixel high on a reversed `y` axis.
- 2df966a: Updated `scatter` margins to match the other charts, which moves the plot a few pixels without a y axis or over categories.
- 0142126: Fixed the `download` menu and legend focus of charts in shadow DOM, where a click on a format saved nothing.
- b32a829: Fixed the dot of a `sparkline` with `point: 'pulse'` reaching past the edge of the chart.
- b32a829: Fixed `endLabels` of a stacked chart standing at zero when the series ends with a gap.
- b32a829: Fixed stacked lines leaving the chart where they total zero on a `'log'` axis.
- c03efb8: Fixed `threshold` coloring the wrong side of a line on a reversed axis.
- b32a829: Fixed the index `x.format` gets for time ticks in a `view`: it is `-1`, as without one.
- 8212583: Fixed files of a chart without a `title` being named after its series, not `chart`.
- a5dacb1: Fixed `valueLabels: { badge: true }` ignoring the custom `color` of a series, node or slice, and the color past a `threshold`.
- a5dacb1: Fixed `valueLabels` of a bar on `axis: 'y2'` beside a stack sitting in its middle, not at its end.
- a5dacb1: Fixed `valueLabels` of `bar` charts lying on the bars, not past their end, on an axis with `min` above `max`.
- 4ae8bde: Fixed tooltips, dots, end labels and pulses drawn outside the chart for values past `y.min` or `y.max`.
- b32a829: Fixed values past the last of `labels` stretching the axis and showing in `endLabels`.
- 8212583: Fixed `valueLabels` writing values a second time in `treemap` and `funnel` charts.
- 83b00d9: Fixed long labels of `radar` and `sankey` charts being cut in the middle of an emoji.
- bc1b8c0: Fixed the zoomed or brushed range moving to other labels with new data; a range at the end of the data follows it.

## 0.4.0

### Minor Changes

- 7c335b9: Added `activePoints` option that turns off the dot on the hovered point.
- 7c335b9: Added `dash` and `labelBackground` options to annotations.
- cdec6ec: Added `brush` and `selection` options: a chart whose marked range is the `view` of the charts in its `sync` group.
- 620f1c1: Added `zoom` and `view` options to `line`, `area`, `bar` and `candlestick` charts, enabled by `@tabler/charts/zoom`.
- 7c335b9: Added `crosshair: { value: true }` that shows the value under the pointer on the value axis.
- 05aecd6: Added `'csv'` format to the `download` menu and `downloadChart()`, and an `exportCSV()` function for the chart data.
- 7e4f979: Three additions for charts that carry a forecast and read without a legend:
  
  - `series.dashFrom` (line and area charts) dashes a line only from a label on: solid before it, `dash` (`'5 4'` by default) after.
  - `endLabels` (line and area charts) names each line at its end, with its last value, beside the plot; labels of lines that end close together are moved apart and joined to their points. On the core it needs `@tabler/charts/end-labels`.
  - An annotation with both a single `x` and a single `y` is now a point: a dot at that category and value, with its label beside it. Before, such an annotation drew the line at `y` and ignored `x`.
- 7c335b9: Added `legend.withinHeight` option that keeps the legend inside the chart's `height`.
- b656e49: `labels: true` on pie and donut charts names every slice beside the chart, with its share, in a column on the side the slice is on; a thin line joins each label to its slice. Labels of small neighboring slices are moved apart so none overlap, and the pie gets smaller to leave them room. `labels: { value: 'value' }` writes the values instead of the shares, `{ value: false }` the names alone. A chart too small for the labels is drawn without them. On the core it needs `@tabler/charts/slice-labels`.
- 7394238: Added `rangeBar` chart type: a bar from `from` to `to` per row, on a time or number axis, for timelines and floating bars.
- d531942: `x.rotate: true` turns the category labels below a line, area or vertical bar chart 90°, reading bottom to top, so that a chart with many or long categories keeps a label on every one instead of dropping some. The plot leaves room for the longest label. It does nothing on a time axis or in horizontal bars.
- 0600361: Added `labels` to the `scatter` chart data, and text `x` values, to draw points over a category axis.
- dc6d1e1: Updated series colors 1–5 to read the `--tblr-chart-1` … `--tblr-chart-5` palette on a Tabler page; series 6 is `--tblr-cyan`.
- f6da46d: Added `colorBy: 'value'` to the `treemap` chart to shade tiles by value, with `min`, `max`, `colors` and `mid` for the scale.
- fc3a77e: Added `valueLabels.overMarks` option that keeps the labels of a line where it crosses the bars.

### Patch Changes

- 21c0571: Fixed `endLabels` joining lines to use the series `color` instead of the palette color.
- 1a214e2: A point annotation whose label has no room in the plot (a narrow chart, say) now leaves the label out and keeps its dot, instead of drawing the label over the plot's edge and over other labels.

## 0.3.0

### Minor Changes

- f818a64: **Breaking for custom chart types and plugins that read hits.** Reworked the chart type API:
  
  - `render()` returns `{ content, interaction }` instead of calling `ctx.onHitTest(interaction)`; `onHitTest` is gone from `RenderContext`. A type without interaction can still return its content alone.
  - `Hit` names its hover shape in `highlight` (`{ kind: 'crosshair' | 'band' | 'spoke' | 'halo', … }`), replacing `band`, `guide` and `mark`.
  - Added `prepare()` to chart types: a chart model worked out once per config that `render()`, `legend()` and `table()` read.
  - Added `sweep` to `ChartType`: the arc animation of `pie`, `donut` and `gauge`, installed by the chart instead of `render()`.
  
  To migrate a custom type, replace `ctx.onHitTest(interaction); return content` with `return { content, interaction }`, and `mark: { d, x, y }` with `highlight: { kind: 'halo', d, x, y }` (`band` becomes `{ kind: 'band', … }`, `guide` becomes `{ kind: 'spoke', … }`).
- 67c0307: Added `title` to the `x` and `y` axis options. A title stands past the labels of its axis: turned 90° beside a vertical axis (on the right in `rtl`), level below the horizontal one. In horizontal bar charts `x.title` is the one beside the categories and `y.title` goes below the values.
- 0f5373f: Added `calendar` chart type that shows one value per day as a grid of weeks.
- 3c7ce79: Added `funnel` chart type that shows how many get from each stage of a process to the next.
- 9437acd: Added `legend.position` `'left'`, `'right'` and `'auto'`: the legend sits beside the chart with its entries stacked, and the chart takes the remaining width (sides swap in `rtl`). `'auto'` puts it on the right when the chart keeps two thirds of the container, and below it otherwise. Exports draw it where the page shows it, and `data-tc-legend` takes the new positions.
- ca83f3e: Added `map` chart type that shades the regions of a map by value, with markers, lines, zoom and region selection, and the `world` map in `@tabler/charts/maps/world`.
- 5f117d0: Added a second value axis to line, area and vertical bar charts: series with `axis: 'y2'` are drawn against their own scale, on the right of the plot (on the left in `rtl`). `y2` takes the same options as `y`, `title` included. Its series stay out of stacks, their bars stand beside the stack, and tooltips, value labels and the data table read them in the format of their own axis.
- 60448d5: Added `series.valueLabels`: labels one series (`true`) or leaves it out (`false`), whatever the chart's `valueLabels` says. Value labels now carry their series classes (`tc-series tc-series-{n}`).

### Patch Changes

- f6a94b1: Updated `line`, `area`, `radar` and `sparkline` to draw point shapes as they render, and deprecated `shapesStep`.
- 47d6eb4: Updated `Chart` and `useChart()` to take an `HTMLElement` target, so `chart.element` is typed as `HTMLElement`.
- a07f7dd: Updated `rtl` option to mirror the `percentageBar` chart too.
- 48178cb: Fixed the hover highlight of a `sankey` flow covering the node labels drawn on it.
- 2d57d21: Updated legend and tooltip swatch shapes to come from `--tc-shape` set on each entry, instead of a rule per shape in `style.css`.

## 0.2.0

### Minor Changes

- d664260: Added `percentageBar` chart type that shows parts of a whole as segments of one horizontal bar.
- c7de5e8: Added `maxSlices` option to `pie` and `donut` charts; slices past nine are now grouped into `Others` by default.
- e8c4b2a: Added `rtl` option that mirrors charts, legend, tooltip and download menu for right-to-left pages.
- fc08c1c: Added `treemap` chart type that shows parts of a whole as tiles, with `children` entries for groups.

### Patch Changes

- 4d22484: Fixed axis labels overlapping the plot on right-to-left pages.

## 0.1.0

### Minor Changes

- 30ca18c: Tooltips are dark by default: a dark box with light text, in light and dark mode alike, reading Tabler's `--tblr-dark` (or `--tblr-tooltip-bg` in the Bootstrap preset) when present. The previous white tooltip is back with `tooltip: { theme: 'light' }`, `tooltip="light"` on the element and `data-tc-tooltip="light"` in the data API. New `--tc-tooltip-light-*` tokens tune the light variant, `--tc-tooltip-muted` the secondary text; the download menu no longer shares the tooltip colors.
- fff1c36: New `parliament` chart: election results as a hemicycle, a dot per seat on concentric benches, each party a wedge of them in data order from the left, with the number of seats in the middle. Options `total` (vacant seats), `rows`, `angle` (`360` for a full ring), `startAngle`, `innerRadius`, `gap`, `format`, `center` and `padding`; entry `@tabler/charts/parliament`, `ParliamentChart` in React and Vue, type `parliament` in the element and the data API.
