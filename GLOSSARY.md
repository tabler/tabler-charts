# Tabler Charts

A dependency-free SVG charting library: a chart is worked out from its options and size as a tree of nodes, then written as a string or mounted in the page.

## Language

**Chart type**:
One kind of chart (line, pie, funnel…), including ones users write themselves; it turns options into chart content.
_Avoid_: chart plugin, renderer

**Chart model**:
What a chart type works out from its options alone, before any size or hidden series are known: the grouped, sorted, cleaned data its legend, table and rendering all read.
_Avoid_: prepared data, state

**Natural height**:
The height a chart type gives itself at a width when the user sets neither a height nor an aspect ratio, such as the 16 pixels of a percentage bar.
_Avoid_: default height, auto ratio

**Render result**:
What a chart type produces for one size: the chart content, and how it answers pointer and keyboard interaction.
_Avoid_: layout, output

**Hit**:
What lies under the pointer or keyboard focus: a category, its values in every series, and where it sits.
_Avoid_: hover data, point

**Anchor**:
The position of a hit's category in the chart, where a tooltip points.
_Avoid_: tooltip position

**Highlight**:
The one shape drawn to mark a hit — a crosshair, a band, a radar spoke or a halo around a slice.
_Avoid_: hover mark, guide

**Others**:
The one slice or segment that groups the smallest parts past `maxSlices`, last and in the "other" color.
_Avoid_: rest, remainder

**Optional feature**:
Code a chart type uses only when an option asks for it (a time axis, a log scale, annotations…), loaded by importing its entry point.
_Avoid_: plugin, extension

**Plot area**:
The rectangle the data is drawn in, inside the axes and the padding.
_Avoid_: inner rect, chart area

**Axis frame**:
The space around the plot area: the labels and titles of its axes, the labels that reach past its corners, and the room for marks on its edge.
_Avoid_: margins (for the whole), gutter

**Start side / end side**:
The side a chart is read from (the left, or the right in a right-to-left chart) and the side opposite it; the axis beside the plot sits on the start side.
_Avoid_: mirror image, left/right when the reading direction matters

**Marker**:
The shape a series' point is drawn as, by its color slot, when point shapes are on (`shapes`, or `patterns: true`).
_Avoid_: symbol, point shape (for the drawn thing)

**Swatch**:
The small drawing that stands for a series in a legend or tooltip entry: a dot, a marker or a short line, in the style of the series.
_Avoid_: legend icon, bullet, key

**Icon**:
A small drawing given with a series, slice or ring (a logo, a flag) and shown before its name. It stands beside the swatch, not in its place.
_Avoid_: logo, image, symbol

**Legend entry**:
What the legend lists, hides and highlights as one: a series, a slice, a range of values or a color, with a key. A mark belongs to one entry, or is shared by several, whatever its color slot.
_Avoid_: legend item, series (for a range or a color)

**Built-in chart type**:
A chart type that ships with the library, with its own entry point, a component in each framework adapter and a size budget; the opposite of a chart type a user writes.
_Avoid_: default type, core type

**Trend line**:
A line worked out from the values of a series and drawn over it, in its color: the line of best fit, a moving average, or the average or median as a level line (`series.trend`). It belongs to the legend entry of its series, and a named one is read in the tooltip and the data table.
_Avoid_: regression (for the drawn line), indicator, reference line (that is an annotation: a value the page gives)
