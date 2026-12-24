import type { DataTable } from './a11y.ts'
import type { ValueLabelOptions } from './charts/value-labels.ts'
import { type Features, feature, features } from './features.ts'
import type { Locale, NumberFormat } from './format.ts'
import { type Hit, hitKey, type Interaction, indexOfLabel, isAt } from './interaction.ts'
import { addInsets, type Insets, insets } from './layout.ts'
import { defaultHidden, type LegendItem, type LegendOptions } from './legend.ts'
import type { ChartPlugin, PluginInstance } from './plugin.ts'
import type { DownloadOption } from './plugins/download.ts'
import { render } from './render/dom.ts'
import { renderToString } from './render/string.ts'
import { observeResize } from './resize.ts'
import { cancel, schedule } from './scheduler.ts'
import type { TooltipOptions } from './tooltip.ts'
import { type ChildInput, type ClassValue, h, type Props, type VNode } from './vnode.ts'

/** Size and environment a chart type renders into. */
export interface RenderContext {
  width: number
  height: number
  /** Font size used to estimate label sizes. */
  fontSize: number
  locale: Locale
  /** Unique, stable prefix for ids inside this chart. */
  id: string
  /** Keys of legend entries (series) currently hidden. */
  hidden: ReadonlySet<string>
  /** Lay the chart out right to left (the `rtl` option, resolved). */
  rtl?: boolean
  /** Space plugins add around the plot, on top of the `padding` option. */
  margin?: Insets | undefined
}

/** What a chart type's `table()` sees: no size, since a table has none. */
export interface TableContext extends Pick<RenderContext, 'locale' | 'hidden' | 'rtl'> {
  /**
   * Set when the table is for a file (`exportCSV()`), which wants numbers as
   * they are, dates in ISO 8601 and nothing for a missing value. A chart type
   * that does not read it gives the text of its table.
   */
  plain?: PlainCells | undefined
}

/** What a table for a file is written with. */
export interface PlainCells {
  /** Writes timestamps in ISO 8601, all as exact as the most exact of `stamps` needs. */
  dates(stamps: readonly number[], utc: boolean): (ms: number) => string
}

/**
 * What a chart type renders for one size: the content of the root `<svg>`,
 * and how pointer and keyboard map to its data (none, when left out).
 */
export interface RenderResult {
  content: ChildInput
  interaction?: Interaction
}

/**
 * A chart type plugin (`line`, `bar`, …). Works out its model from the chart
 * options and renders it into the content of the root `<svg>`.
 *
 * `M` is the chart model, what `prepare()` works out from the options alone
 * (the options themselves for a type without `prepare()`): `render()`,
 * `legend()`, `table()` and `height()` all read it, so a type groups or sorts
 * its data once per config, not once for each of them. `ChartType<never>`
 * stands for any chart type.
 */
export interface ChartType<
  O extends object = object,
  M extends object = [O] extends [never] ? object : O,
> {
  readonly name: string
  /**
   * Clean options that may come from outside (data, annotations, axis
   * bounds from users, APIs, JSON) into the shape `render()` expects; called
   * as the config comes in, before anything reads it.
   */
  clean?(options: O): unknown
  /**
   * The chart model of the (cleaned) options: whatever the legend, the table
   * and every render share. It knows neither the size nor the hidden series
   * (the legend that hides them reads it). Called once per config.
   */
  prepare?(options: O): M
  /** The chart content for a size: bare content, or with its interaction. */
  render(model: M, context: RenderContext): ChildInput | RenderResult
  /**
   * Height in pixels at a width, for a type that is not half as tall as it is
   * wide. Asked only when neither `height` nor `aspectRatio` is set;
   * `undefined` leaves it at the usual half of the width.
   */
  height?(model: M, width: number): number | undefined
  /** Entries for the legend (series, slices); charts without it get no legend. */
  legend?(model: M): LegendItem[]
  /**
   * The data as a text table, for screen readers and the visible table
   * option. `limit` is the most rows wanted; report the real count in `total`.
   */
  table?(model: M, context: TableContext, limit: number): DataTable
  /**
   * Whether the chart should be focusable and keyboard-navigable by default
   * (`keyboard` in the config overrides it). Decorative types such as
   * sparklines opt out so a page of stat tiles does not multiply tab stops.
   */
  readonly keyboard?: boolean
  /**
   * Whether the chart shows a legend by default (`legend` in the config
   * overrides it). A type that writes the names of its series beside their
   * marks opts out. Left out, two or more entries bring the legend.
   */
  readonly showLegend?: boolean
  /**
   * How the chart's marks turn to new data in the DOM, where CSS cannot
   * animate them (arcs sweeping to their new angles). A chart in the page
   * installs it; it is part of the type, not of a module that loads, so it
   * ships only with the types that use it.
   */
  readonly sweep?: Features['sweep']
  /**
   * How value labels (`valueLabels`) read this chart type, when not as bars
   * or points: `marks: 'slice'` writes each value as its share, inside its
   * slice; `marks: 'cell'` writes it in the middle of its mark. `format`
   * names the number format of the values in the options (by default a label
   * shows the text of the tooltip). `own` tells when the chart type writes
   * its values itself, so they get no labels as well.
   */
  readonly valueLabels?: {
    marks?: 'slice' | 'cell'
    own?(model: M): boolean
    /** @deprecated Say `colors` of the chart type returns `'value'`. */
    scaled?(model: M): boolean
    format?(model: M): NumberFormat | undefined
  }
  /**
   * `true` for a type whose categories can be shown in a window (the `view`
   * option, its `prepare()` being `windowed`): the zoom and the brush apply to
   * it. A type says so itself, so it keeps them under another name.
   */
  readonly windowed?: true
  /**
   * What the colors of the marks show, when not their series: `'value'` for
   * shades of a scale (heatmap, calendar, map), `'flow'` for colors that
   * overlap (sankey links). Such marks wear no pattern fills, and their legend
   * and tooltip swatches keep plain colors, also in forced colors; value
   * labels on a `'value'` mark keep the series color. The root `<svg>` has the
   * class `tc-colors-value` or `tc-colors-flow`.
   */
  colors?(model: M): 'value' | 'flow' | undefined
  /**
   * Plugins the chart type brings along (the zoom of a map), installed after
   * the default ones while a chart has this type.
   */
  readonly plugins?: readonly ChartPlugin[]
}

export type { DataTable, LegendItem }

export interface CrosshairOptions {
  /** A line through the pointer, and the value under it on the value axis. Defaults to `false`. */
  value?: boolean
}

/** Whether the chart shows the value under the pointer on its value axis. */
export const cursorValue = (config: BaseOptions): boolean =>
  typeof config.crosshair === 'object' && config.crosshair?.value === true

/** Options shared by every chart type. */
export interface BaseOptions {
  /** Fixed width in pixels. Defaults to the container width. */
  width?: number
  /**
   * Height in pixels, or `'container'` to follow the container's height (the
   * container then needs a height of its own). Defaults to width / aspectRatio.
   */
  height?: number | 'container'
  /** Width to height ratio used when `height` is not set. Defaults to `2`. */
  aspectRatio?: number
  /** Accessible name of the chart. */
  title?: string
  /** Longer accessible description. */
  description?: string
  /** Extra classes on the root `<svg>`. */
  class?: ClassValue
  /** Locale for number and date formatting. Set it explicitly for SSR. */
  locale?: Locale
  /**
   * Mirror the layout for right-to-left pages: the value axis on the right
   * and categories running from the right (`x.reverse` overrides the latter).
   * `'auto'` follows the `direction` of the container (left to right in SSR).
   * The legend, the tooltip and the download menu read right to left with it.
   * Cartesian charts, heatmaps, sparklines, sankey diagrams and percentage
   * bars. Defaults to `false`.
   */
  rtl?: boolean | 'auto'
  /**
   * Font size used to lay out labels. In the browser it is read from the
   * `--tc-font-size` custom property of the container when not set; set it
   * explicitly for SSR so server and client layouts match. Defaults to `12`.
   */
  fontSize?: number
  /** Id prefix; set it explicitly for SSR so server and client ids match. */
  id?: string
  /** Show a tooltip on hover, optionally with custom content. Defaults to `true`. */
  tooltip?: boolean | TooltipOptions
  /**
   * Show a vertical crosshair on hover (point charts). `{ value: true }` also
   * draws a line through the pointer across the plot, with the value there
   * written on the value axis (line, area, bar and candlestick charts; on the
   * first axis of a chart with two). Defaults to `true`.
   */
  crosshair?: boolean | CrosshairOptions
  /**
   * Draw a dot on every value of the hovered category (point charts).
   * `false` leaves the crosshair and the tooltip. Defaults to `true`.
   */
  activePoints?: boolean
  /**
   * Show a legend with toggles. Defaults to showing it for two or more entries
   * (never for a slope chart, which names its lines).
   */
  legend?: boolean | LegendOptions
  /**
   * Animate entrances and data updates (reduced motion always wins). By
   * default charts animate unless they draw more than 1000 elements (e.g. a
   * scatter of a thousand points), where transitions cost far more frame
   * time than they show; `true` animates those too.
   */
  animate?: boolean
  /**
   * Fill bars, areas, slices, rings and bubbles with patterns (and dash
   * lines), so series do not depend on color alone: `true` always, `'auto'`
   * (the default) only in forced colors (Windows High Contrast), where the
   * colors are gone, `false` never. Needs `@tabler/charts/patterns` on the
   * core (`@tabler/charts` includes it).
   */
  patterns?: boolean | 'auto'
  /**
   * Write the values on the marks: bars at their end, stacked segments,
   * cells and slices inside (slices show their share), lines and points
   * above their last point (`points: 'all'` for every one). Labels that do
   * not fit are left out (`overMarks: true` keeps the labels of a line
   * where it crosses the bars). A series' own `valueLabels` overrides this for
   * that series, and each label carries its series classes
   * (`tc-series tc-series-{n}`). Needs `@tabler/charts/value-labels` on the
   * core (`@tabler/charts` includes it).
   */
  valueLabels?: boolean | ValueLabelOptions
  /**
   * Share the hover with the other charts of this group: the category under
   * the pointer is highlighted in all of them (matched by label), with its
   * tooltip. Needs the `sync()` plugin (the `Chart` of `@tabler/charts` has it).
   */
  sync?: string
  /**
   * Give the points of each series a shape of their own (circle, square,
   * triangle, diamond…) in line, radar and scatter charts, so they do not
   * depend on color alone. Defaults to `patterns === true`. Needs
   * `@tabler/charts/point-shapes` on the core (`@tabler/charts` includes it).
   */
  shapes?: boolean
  /**
   * Render the data as an HTML table: visually hidden for screen readers
   * (`true`, the default), shown below the chart (`'visible'`), or not at all.
   * An object sets `visible` and `maxRows` (default 1000; longer data is cut
   * and the caption says so).
   */
  table?: boolean | 'visible' | { visible?: boolean; maxRows?: number }
  /** Make the chart focusable and navigable with arrow keys. Defaults to `true`. */
  keyboard?: boolean
  /**
   * A download menu in the chart's corner: `true` offers PNG and SVG, a list
   * picks the formats (`['png', 'svg', 'jpeg', 'webp', 'csv']`), an object also
   * sets the file name and the export options. Needs `@tabler/charts/export`
   * imported, and on the core the `download()` plugin (the `Chart` of
   * `@tabler/charts` has it).
   */
  download?: DownloadOption
  /**
   * Extra plugins, installed when the chart is created. The default `Chart`
   * from `@tabler/charts` already includes the built-in ones; the bare `Chart`
   * from `@tabler/charts/core` only runs these.
   */
  plugins?: readonly ChartPlugin[]
}

/** Full chart configuration: base options, the chart type and its options. */
export type ChartConfig<O extends object = object> = BaseOptions &
  O & { type: ChartType<O, object> }

export interface Size {
  width: number
  height: number
}

const DEFAULT_WIDTH = 600
const DEFAULT_ASPECT_RATIO = 2
const DEFAULT_FONT_SIZE = 12

let uid = 0
const nextId = (): string => `tc-${++uid}`

/**
 * Resolve the final pixel size from options and the measured container size.
 * The height is the first of these that is set: `height` (in pixels, or the
 * container's), the width by `aspectRatio`, the chart type's own height, half
 * of the width.
 */
export function resolveSize(options: BaseOptions, measured?: Partial<Size>): Size {
  return sizeOf(cleanData(options as ChartConfig<object>), measured)
}

/** `resolveSize()` for a config that is cleaned already. */
function sizeOf(options: ChartConfig<object>, measured?: Partial<Size>): Size {
  const measuredWidth = measured?.width ?? 0
  // (Sizes that are not finite numbers count as not set.)
  const width = Math.max(
    0,
    Math.round(
      Number.isFinite(options.width)
        ? (options.width as number)
        : measuredWidth > 0
          ? measuredWidth
          : DEFAULT_WIDTH,
    ),
  )
  const ratio = options.aspectRatio
  const height = Number.isFinite(options.height)
    ? (options.height as number)
    : options.height === 'container' && (measured?.height ?? 0) > 0
      ? (measured?.height as number)
      : ratio && ratio > 0
        ? width / ratio
        : (options.type?.height?.(chartModel(options), width) ?? width / DEFAULT_ASPECT_RATIO)
  return { width, height: Math.max(0, Math.round(height)) }
}

/**
 * What markup made at `size`, without knowing the width, does in a container of
 * another width: `'scale'` when the height follows the width by a ratio, `'fill'`
 * when the height stays the same, `undefined` when neither can be told.
 */
export function fluidSize(options: ChartConfig<object>, size: Size): 'scale' | 'fill' | undefined {
  if (Number.isFinite(options.width) || options.height === 'container') return
  const { height } = sizeOf(options, { width: size.width * 2 })
  if (height === size.height) return 'fill'
  // (Both heights are rounded.)
  return Math.abs(height - size.height * 2) <= 1 ? 'scale' : undefined
}

/** Chart models by the config they were worked out from. */
const models = /* @__PURE__ */ new WeakMap<object, object>()

/** What the colors of a chart's marks show, when not their series (`ChartType.colors`). */
export const colorsOf = (config: ChartConfig<object>): 'value' | 'flow' | undefined =>
  config.type.colors?.(chartModel(config) as never)

/**
 * The chart model of a config: what its type's `prepare()` works out from
 * it, once per config object, or the config itself for a type without one.
 */
export function chartModel(config: ChartConfig<object>): object {
  const { prepare } = config.type
  if (!prepare) return config
  const model = models.get(config) ?? prepare(config)
  models.set(config, model)
  return model
}

/** Run the chart type's `render()` for a config and context, and the optional steps after it. */
function renderContent(config: ChartConfig<object>, ctx: RenderContext): RenderResult {
  const out = config.type.render(chartModel(config), ctx)
  // Bare content has no `content` of its own (nodes, lists and text do not).
  const result =
    (out as RenderResult | null)?.content !== undefined
      ? (out as RenderResult)
      : { content: out as ChildInput }
  // Optional features finish the content (point shapes, value labels).
  if (features.post) result.content = features.post(config, result.content, result.interaction, ctx)
  return result
}

/** What a render context is made for, besides the config. */
export interface ContextOptions {
  size: Size
  /** Id prefix of the chart. */
  id: string
  hidden: ReadonlySet<string>
  /** Measured font size, used when the config sets none. */
  fontSize?: number
  /** The resolved `rtl` option; by default `rtl: true` in the config. */
  rtl?: boolean
  /** Space plugins add around the plot. */
  margin?: Insets | undefined
}

/** Render context for a config and size. */
export function renderContext<O extends object>(
  config: ChartConfig<O>,
  { size, id, hidden, fontSize, rtl = config.rtl === true, margin }: ContextOptions,
): RenderContext {
  return {
    rtl,
    width: size.width,
    height: size.height,
    fontSize: config.fontSize ?? fontSize ?? DEFAULT_FONT_SIZE,
    locale: config.locale,
    id,
    hidden,
    margin,
  }
}

/**
 * The config as cleaned by its chart type, without the options that are
 * numbers nothing can be drawn with (NaN, ±Infinity, from a division or a
 * parse gone wrong outside): their defaults apply, as if they were left out.
 */
export function cleanData<O extends object>(config: ChartConfig<O>): ChartConfig<O> {
  const out = {
    ...(config.type?.clean ? (config.type.clean(config) as object) : config),
  } as Record<string, unknown>
  for (const key in out) {
    if (typeof out[key] === 'number' && !Number.isFinite(out[key])) delete out[key]
  }
  return out as ChartConfig<O>
}

function assertType(config: ChartConfig<object>): void {
  if (!config.type || typeof config.type.render !== 'function') {
    throw new TypeError('@tabler/charts: `type` must be a chart type such as line.')
  }
}

const POSITIONS: readonly unknown[] = ['top', 'bottom', 'left', 'right', 'auto', 'auto-left']

/** Legend entries of a config, whether a legend is shown and where. */
export interface ResolvedLegend {
  items: LegendItem[]
  show: boolean
  position: NonNullable<LegendOptions['position']>
}

/** Legend entries of a config, and whether the legend is shown. */
export function resolveLegend<O extends object>(config: ChartConfig<O>): ResolvedLegend {
  const items = config.type.legend?.(chartModel(config)) ?? []
  const option = config.legend
  const show =
    option === undefined
      ? (config.type.showLegend ?? items.length >= 2)
      : option !== false && items.length > 0
  const asked = typeof option === 'object' ? option.position : undefined
  const position = asked && POSITIONS.includes(asked) ? asked : 'top'
  return { items, show, position }
}

/**
 * The chart's accessible name: its `title`, or else the chart type and its
 * legend entries ("line chart: Visitors, Sign-ups"), since an image without
 * a name is announced as nothing at all. Set `title` for a name in the
 * page's language.
 */
export function chartLabel(config: ChartConfig<object>): string {
  if (config.title) return config.title
  const names = resolveLegend(config)
    .items.map((item) => item.name)
    .filter(Boolean)
  const shown = names.slice(0, 6).join(', ')
  // Screen readers do not care for capitals; a long list of names is cut short.
  return `${config.type.name} chart${names.length ? `: ${shown}${names.length > 6 ? ', …' : ''}` : ''}`
}

/** Elements beyond which charts skip transitions unless `animate: true`. */
const ANIMATION_LIMIT = 1000

/** Number of elements in chart content. */
const countNodes = (child: ChildInput): number =>
  Array.isArray(child)
    ? child.reduce((n: number, c: ChildInput) => n + countNodes(c), 0)
    : child && typeof child === 'object'
      ? 1 + countNodes((child as VNode).children)
      : 0

/** Whether a chart renders without transitions: asked to, or too big to animate cheaply. */
const isStatic = (config: ChartConfig<object>, content: ChildInput): boolean =>
  config.animate === false || (config.animate !== true && countNodes(content) > ANIMATION_LIMIT)

/** Wrap chart content (and hover layers) in the accessible root `<svg>`. */
function composeChart(
  config: ChartConfig<object>,
  size: Size,
  id: string,
  still: boolean,
  content: ChildInput,
  underlay?: ChildInput,
  overlay?: ChildInput,
  extraAttrs?: Props,
  rtl: boolean = config.rtl === true,
): VNode {
  const { width, height } = size
  const descId = config.description ? `${id}-desc` : undefined
  const { patterns } = config
  const colors = colorsOf(config)
  // [class, root style, defs] of the pattern fills, when the chart has them.
  const fills =
    patterns === false || colors
      ? undefined
      : (patterns === true ? feature('patterns') : features.patterns)?.(config, id)
  return h(
    'svg',
    {
      class: [
        'tc-chart',
        `tc-chart-${config.type.name}`,
        colors && `tc-colors-${colors}`,
        still && 'tc-static',
        rtl && 'tc-rtl',
        fills?.[0],
        config.class,
      ],
      style: fills?.[1],
      viewBox: `0 0 ${width} ${height}`,
      width,
      height,
      role: 'img',
      // An svg <title> would also show as a native tooltip, so the name is an attribute.
      'aria-label': chartLabel(config),
      'aria-describedby': descId,
      ...extraAttrs,
    },
    // Keyed, so their coming and going never shifts the (unkeyed) chart
    // content in the DOM patcher: that would recreate it and restart animations.
    descId && h('desc', { key: 'desc', id: descId }, config.description),
    fills?.[2],
    underlay && h('g', { key: 'hover-under', class: 'tc-hover-layer' }, underlay),
    content,
    overlay && h('g', { key: 'hover-over', class: 'tc-hover-layer' }, overlay),
  )
}

/** A chart built without the DOM: its root `<svg>`, and how it answers interaction. */
export interface BuiltChart {
  svg: VNode
  interaction?: Interaction
}

/**
 * Build a chart for a size: a pure function of the config and size, shared
 * by the DOM chart and server-side rendering. `buildChart()` keeps the svg.
 */
export function renderChart<O extends object>(
  config: ChartConfig<O>,
  size: Size,
  id: string = config.id ?? 'tc',
): BuiltChart {
  assertType(config)
  const base: ChartConfig<object> = cleanData(config)
  const hidden = defaultHidden(resolveLegend(base).items)
  const { content, interaction } = renderContent(base, renderContext(base, { size, id, hidden }))
  return { svg: composeChart(base, size, id, isStatic(base, content), content), interaction }
}

/** Build the VNode tree of a chart for a size (see `renderChart()`). */
export function buildChart<O extends object>(
  config: ChartConfig<O>,
  size: Size,
  id?: string,
): VNode {
  return renderChart(config, size, id).svg
}

/**
 * Render a chart to an SVG string, e.g. on the server.
 *
 * ```ts
 * chartToString({ type: line, data, id: 'sales', locale: 'en-US' }, { width: 600, height: 300 })
 * ```
 */
export function chartToString<O extends object>(config: ChartConfig<O>, size: Size): string {
  return renderToString(renderChart(config, size).svg)
}

export interface ChartEvents {
  /** A legend entry was toggled (by the user or `toggleSeries()`). */
  'legend-toggle': { key: string; name: string; index: number; hidden: boolean }
  /**
   * After the chart content rendered into the DOM (not on hover-only updates).
   * The first one comes right after the code that creates the chart.
   */
  render: { size: Size }
  /**
   * The highlighted category (or mark) changed, or its data changed while
   * highlighted. `hit` is `null` when the pointer left the plot.
   */
  hover: { hit: Hit | null; event?: PointerEvent }
  /** A click on the plot. */
  click: { hit: Hit; event: MouseEvent }
  /**
   * A click or a key changed the selected regions of a map (`select`): the
   * codes now selected, and the one that changed.
   */
  select: { selected: string[]; code: string }
}

/** The name of every chart event, for adapters that pass them all on. */
export const chartEvents: readonly (keyof ChartEvents)[] = [
  'hover',
  'click',
  'legend-toggle',
  'render',
  'select',
]

type Handler<T> = (event: T) => void

/** The handlers of each event: a `Map` that knows which event its key names. */
interface Handlers extends Map<keyof ChartEvents, Set<Handler<never>>> {
  get<K extends keyof ChartEvents>(name: K): Set<Handler<ChartEvents[K]>> | undefined
  set<K extends keyof ChartEvents>(name: K, handlers: Set<Handler<ChartEvents[K]>>): this
}

/** Where the current highlight came from. */
type Source =
  | { kind: 'pointer'; x: number; y: number }
  /** A category, kept by its label; `index` is where it was last (`-1` for not seen yet). */
  | { kind: 'index'; index: number; label: string | number; seriesIndex: number | undefined }

/** The output of a chart type, with what it was built for. */
interface Content<O extends object> {
  cfg: ChartConfig<O>
  width: number
  height: number
  hidden: string
  fontSize: number | undefined
  rtl: boolean
  margin: Insets
  content: ChildInput
  /** Whether the content renders without transitions. */
  still: boolean
}

/** The chart's own svg in its container. */
const ROOT = ':scope > svg.tc-chart'

/** The computed style of an element, where there is one (not on the server). */
const computed = (el: Element): CSSStyleDeclaration | undefined =>
  typeof getComputedStyle === 'function' ? getComputedStyle(el) : undefined

/**
 * Options that a reader changes too, by zooming, with a brush or by
 * selecting on a map, and what lets them: without it the value is the page's.
 */
const READER: Readonly<Record<string, readonly string[]>> = {
  view: ['zoom', 'sync'],
  selection: ['brush'],
  selected: ['select'],
}
type Values = Record<string, unknown>

/** Whether a legend entry was shown or hidden, and what the page's own `hidden` was then. */
interface Choice {
  hidden: boolean
  given: boolean
}

/** Whether two chart types draw the same kind of data, so that a legend entry of one is that of the other. */
const sameKind = (a: ChartType<never>, b: ChartType<never>): boolean =>
  a.name === b.name || (!!a.prepare && a.prepare === b.prepare)

/** The chart on each element. */
const mounted = /* @__PURE__ */ new WeakMap<Element, Chart<object>>()
/** The chart on an element, if any. */
export const chartOf = (element: Element | null): Chart<object> | undefined =>
  element ? mounted.get(element) : undefined

/**
 * A chart bound to a DOM element: measures its container, renders SVG into
 * it and re-renders on `update()` and resize (batched per animation frame).
 * Features such as the tooltip, the legend and pointer input (`hover` /
 * `click` events, from `pointer()`, which the highlight and tooltip plugins
 * turn on themselves) are plugins; the `Chart` exported by `@tabler/charts`
 * installs the built-in ones.
 *
 * ```ts
 * const chart = new Chart('#sales', { type: line, data })
 * chart.update({ data: next })
 * ```
 */
export class Chart<O extends object = object> {
  /** Element the chart renders into. */
  readonly element: HTMLElement
  /** Id prefix used for elements inside the chart. */
  readonly id: string
  #cfg: ChartConfig<O>
  /** The config the page gave last, of the options a reader changes too. */
  #given: Values = {}
  /** Container size changes, from the shared ResizeObserver. */
  #onResize = (width: number, height: number): void => {
    // Our own SVG sets the container height unless it follows the container.
    const followsHeight = this.#cfg.height === 'container'
    const changed =
      width !== this.#measured.width || (followsHeight && height !== this.#measured.height)
    this.#measured = { width, height }
    // A hidden container (display: none) measures 0×0: nothing to draw until it shows again.
    if (changed && (width || height)) {
      this.#font = undefined
      this.#markResizing()
      this.#schedule()
    }
  }
  #measured: Partial<Size> = {}
  readonly #handlers = new Map() as Handlers
  #unobserve: () => void
  readonly #plugins: PluginInstance[] = []
  /** The chart type's own plugins, where they start among `#plugins` and how many they are. */
  #own: { list?: readonly ChartPlugin[]; at: number; count: number } = { at: 0, count: 0 }
  /** Whether a `render` event was sent (`undefined` before the first render). */
  #told: boolean | undefined
  #destroyed = false
  #current: Interaction | undefined
  #source: Source | undefined
  #hovered = ''
  #hit: Hit | null = null
  /** Chart type output of the last render, reused while only the highlight changes. */
  #cache: Content<O> | undefined
  #resizeTimer: ReturnType<typeof setTimeout> | undefined
  /** What was shown or hidden by the reader or `toggleSeries()`, by legend key. */
  readonly #toggled = new Map<string, Choice>()
  /** The chart type those entries belong to. */
  #toggledIn: ChartType<never> | undefined
  /** Server-rendered svg to take over on the first render, if any. */
  #adopt: Element | null
  /**
   * The measured `--tc-font-size` (`undefined` reads it again). Reading it
   * forces the browser to restyle the page, so new data alone reuses it.
   */
  #font: number | undefined
  /** The resolved `rtl` option, read with the font size (`'auto'` asks the container). */
  #rtl = false

  constructor(
    target: HTMLElement | string,
    config: ChartConfig<O>,
    defaultPlugins: readonly ChartPlugin[] = [],
  ) {
    const element =
      typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target
    if (!element) throw new Error(`@tabler/charts: element "${String(target)}" not found.`)
    // One chart per element: a new one replaces the chart already there.
    mounted.get(element)?.destroy()
    mounted.set(element, this)
    this.element = element
    this.#cfg = this.#give(config)
    this.id = config.id ?? nextId()
    this.#adopt = element.querySelector(ROOT)
    this.#measure()
    this.#unobserve = observeResize(element, this.#onResize)
    try {
      for (const plugin of defaultPlugins) this.#plugins.push(plugin.install(this))
      this.#own.at = this.#plugins.length
      this.#installOwn()
      for (const plugin of config.plugins ?? []) this.#plugins.push(plugin.install(this))
      this.render()
    } catch (error) {
      // Nobody gets this chart to destroy it: leave the element as it was found.
      this.destroy()
      throw error
    }
  }

  /** Current configuration. */
  get config(): ChartConfig<O> {
    return this.#cfg
  }

  /** Whether `destroy()` was called, also by another chart that took the element. */
  get destroyed(): boolean {
    return this.#destroyed
  }

  /** Size of the last render. */
  get size(): Size {
    // In 'container' height mode, plugins such as the legend take part of the
    // container. Only then: measuring them forces a layout of the page.
    let measured = this.#measured
    // A legend beside the chart takes its width (it reads its own layout only then).
    let beside = 0
    for (const plugin of this.#plugins) beside += plugin.reservedWidth?.() ?? 0
    if (beside && measured.width) measured = { ...measured, width: measured.width - beside }
    const { height, legend } = this.#cfg
    // A height in pixels covers the legend when asked to (`legend.withinHeight`).
    const within =
      Number.isFinite(height) && typeof legend === 'object' && legend?.withinHeight === true
    let reserved = 0
    if (within || (height === 'container' && measured.height)) {
      for (const plugin of this.#plugins) reserved += plugin.reservedHeight?.() ?? 0
    }
    if (reserved && !within) {
      measured = { ...measured, height: (measured.height as number) - reserved }
    }
    const size = sizeOf(this.#cfg, measured)
    if (within) size.height = Math.max(0, size.height - Math.round(reserved))
    return size
  }

  /**
   * Whether the chart is laid out right to left: the `rtl` option, with
   * `'auto'` read from the container (together with the font size).
   */
  get rtl(): boolean {
    const cfg = this.#cfg
    if (this.#font === undefined) {
      this.#rtl =
        cfg.rtl === 'auto' ? computed(this.element)?.direction === 'rtl' : cfg.rtl === true
      this.#font = cfg.fontSize ?? this.#measureFontSize()
    }
    return this.#rtl
  }

  /** Font size used by the last render (explicit, measured, or the default). */
  get fontSize(): number {
    return this.#cache?.fontSize ?? this.#cfg.fontSize ?? DEFAULT_FONT_SIZE
  }

  /** How pointer and keyboard map to data for the current render. */
  get interaction(): Interaction | undefined {
    return this.#current
  }

  /** The highlighted category (hover or keyboard), or `null`. */
  get active(): Hit | null {
    return this.#hit
  }

  /**
   * The pointer in chart pixels while it drives the highlight (`undefined`
   * for keyboard highlights). `hitAnchor(chart.active, chart.pointer)` gives
   * where a tooltip belongs either way.
   */
  get pointer(): { x: number; y: number } | undefined {
    const source = this.#source
    return this.#hit && source?.kind === 'pointer' ? { x: source.x, y: source.y } : undefined
  }

  /** Whether the highlight comes from the pointer or from `highlightIndex()` or `highlightLabel()` (keyboard, `sync`). */
  get highlightSource(): 'pointer' | 'index' | undefined {
    return this.#hit ? this.#source?.kind : undefined
  }

  /**
   * Highlight a category by index (and optionally one series in it), as
   * keyboard navigation does. Returns the hit, or `null` for an invalid index.
   */
  highlightIndex(index: number, seriesIndex?: number): Hit | null {
    const hit = this.#current?.hitIndex(index, seriesIndex) ?? null
    if (!hit) return null
    this.#source = { kind: 'index', index, label: hit.label, seriesIndex }
    this.#setHover(hit)
    return hit
  }

  /**
   * Highlight a category by its label (and optionally one series in it). On
   * a time axis the category at that time is found, however either is written.
   * Returns the hit, or `null` when the chart does not show the category
   * now: it is highlighted once it does, e.g. after a zoom or new data.
   */
  highlightLabel(label: string | number | Date, seriesIndex?: number): Hit | null {
    const key = label instanceof Date ? label.getTime() : label
    this.#source = { kind: 'index', index: -1, label: key, seriesIndex }
    const hit = this.#sourceHit()
    this.#setHover(hit)
    return hit
  }

  /**
   * Highlight what lies at a point in chart pixels, as the pointer does (the
   * `pointer()` plugin calls it). Returns the hit, or `null` for none.
   */
  highlightAt(x: number, y: number, event?: PointerEvent): Hit | null {
    const hit = this.hitTest(x, y)
    this.#source = { kind: 'pointer', x, y }
    this.#setHover(hit, event)
    return hit
  }

  /** Remove any highlight. */
  clearHighlight(event?: PointerEvent): void {
    this.#source = undefined
    this.#setHover(null, event)
  }

  /**
   * Show or hide a legend entry (series) by key, name or index; toggles when
   * `hidden` is omitted. Re-renders in the next frame. Stays until the page
   * gives another `hidden` for the entry, or another kind of chart.
   */
  toggleSeries(target: string | number, hidden?: boolean): this {
    const { items } = resolveLegend(this.#cfg)
    const item =
      typeof target === 'number'
        ? items.find((entry) => entry.index === target)
        : (items.find((entry) => entry.key === target) ??
          items.find((entry) => entry.name === target))
    if (!item) return this
    const next = hidden ?? !this.#hiddenSet(items).has(item.key)
    this.#toggled.set(item.key, { hidden: next, given: !!item.hidden })
    this.emit('legend-toggle', { key: item.key, name: item.name, index: item.index, hidden: next })
    this.#schedule()
    return this
  }

  /** Whether a legend entry is hidden. */
  isHidden(key: string): boolean {
    return this.#hiddenSet(resolveLegend(this.#cfg).items).has(key)
  }

  /** Merge `options` into the configuration and re-render in the next frame. */
  update(options: Partial<ChartConfig<O>>): this {
    this.#cfg = cleanData({ ...this.#cfg, ...options })
    // Options such as `class` may change the font size; new data does not.
    for (const key in options) if (key !== 'data') this.#font = undefined
    this.#schedule()
    return this
  }

  /**
   * Replace the whole configuration and re-render in the next frame: options
   * left out go back to their defaults (`update()` would keep them). What the
   * reader zoomed to, marked or selected (`view`, `selection`, `selected`)
   * stays until this is called with another value for it than the last time.
   * So do the series shown or hidden, each with its own `hidden`.
   */
  setConfig(config: ChartConfig<O>): this {
    this.#cfg = this.#give(config)
    this.#font = undefined
    this.#schedule()
    return this
  }

  /** A whole config of the page, with what the reader changed since the one before. */
  #give(config: ChartConfig<O>): ChartConfig<O> {
    const next = { ...cleanData(config) }
    const values = next as Values
    const now = this.#cfg as (ChartConfig<O> & Values) | undefined
    // Another kind of chart, or another map, has no use for the range of this one.
    const alike = now && now.type?.prepare === next.type?.prepare && now.map === values.map
    const given: Values = {}
    for (const key in READER) {
      given[key] = values[key]
      const open = READER[key]?.some((option) => values[option])
      if (alike && open && JSON.stringify(values[key]) === JSON.stringify(this.#given[key]))
        values[key] = now[key]
    }
    this.#given = given
    return next
  }

  /** Replace the data and re-render in the next frame. */
  setData(data: O extends { data: infer D } ? D : never): this {
    return this.update({ data } as unknown as Partial<ChartConfig<O>>)
  }

  /**
   * Re-measure the container and re-render in the next frame. Call it when a
   * container taken out of the page without `destroy()` comes back.
   */
  resize(): this {
    // A container taken out of the page and put back is observed again.
    if (!this.#destroyed) this.#unobserve = observeResize(this.element, this.#onResize)
    this.#measure()
    this.#font = undefined
    this.#schedule()
    return this
  }

  /** Render synchronously now. */
  render(): this {
    if (this.#destroyed) return this
    cancel(this)
    let config: ChartConfig<object> = this.#cfg
    assertType(config)
    this.#installOwn()
    const legend = resolveLegend(this.#cfg)
    const hidden = this.#hiddenSet(legend.items)
    for (const plugin of this.#plugins) plugin.beforeRender?.({ config, legend, hidden })
    // What a plugin updated (the range of other data) is drawn now, not in the next frame.
    if (config !== this.#cfg) {
      config = this.#cfg
      cancel(this)
    }
    const size = this.size
    const { content, stale, changed } = this.#content(size, hidden)
    if (stale) this.#refreshHighlight()

    const adopted = this.#adopt
    render(this.element, this.#compose(content, size), adopted)
    this.#adopt = null
    // The server markup was hydrated in place: snap it to the real size and
    // data instead of morphing (the server could not measure the container).
    if (adopted) this.#markResizing()

    for (const plugin of this.#plugins)
      plugin.afterRender?.({ config, legend, hidden, size, stale, changed })
    if (stale) this.#announce(size)
    return this
  }

  /**
   * Install the plugins the chart type brings along, in place of those of the
   * type before it. The ones from the config are installed once, for good.
   */
  #installOwn(): void {
    const own = this.#own
    const list = this.#cfg.type?.plugins
    if (list === own.list) return
    for (const plugin of this.#plugins.splice(own.at, own.count)) plugin.destroy?.()
    own.list = list
    own.count = 0
    for (const plugin of list ?? []) {
      this.#plugins.splice(own.at + own.count, 0, plugin.install(this))
      own.count++
    }
  }

  /**
   * Emit `render`. The first render runs in the constructor, before anyone
   * can listen, so its event waits for the code that creates the chart to
   * finish (and is dropped when a newer render was told by then).
   */
  #announce(size: Size): void {
    if (this.#told === undefined) {
      this.#told = false
      queueMicrotask(() => {
        if (!this.#told) this.#announce(size)
      })
      return
    }
    this.#told = true
    this.emit('render', { size })
  }

  /**
   * The chart type's output for the current config, size, hidden series and
   * font size: built again when one of them changed (`stale`; `changed` when
   * it is what the chart shows, not only its size), else the one of the last render.
   */
  #content(
    size: Size,
    hidden: ReadonlySet<string>,
  ): { content: Content<O>; stale: boolean; changed: boolean } {
    const cfg = this.#cfg
    const hiddenKey = [...hidden].sort().join('\u0000')
    const rtl = this.rtl
    const fontSize = cfg.fontSize ?? this.#font
    const margin = insets(0)
    for (const plugin of this.#plugins) {
      const more = plugin.margin?.()
      if (more) addInsets(margin, more)
    }

    let cache = this.#cache
    const changed = !cache || cache.cfg !== cfg || cache.hidden !== hiddenKey
    const stale =
      changed ||
      cache?.width !== size.width ||
      cache.height !== size.height ||
      cache.fontSize !== fontSize ||
      cache.rtl !== rtl ||
      JSON.stringify(cache.margin) !== JSON.stringify(margin)
    if (!cache || stale) {
      if (cfg.type.sweep) features.sweep = cfg.type.sweep
      const { content, interaction } = renderContent(
        cfg,
        renderContext(cfg, { size, id: this.id, hidden, fontSize, rtl, margin }),
      )
      this.#current = interaction
      cache = {
        cfg,
        width: size.width,
        height: size.height,
        hidden: hiddenKey,
        fontSize,
        rtl,
        margin,
        content,
        still: isStatic(cfg, content),
      }
      this.#cache = cache
    }
    return { content: cache, stale, changed }
  }

  /** Keep the highlight (and its consumers, like tooltips) in sync with new data or layout. */
  #refreshHighlight(): void {
    if (this.#source) this.#setHover(this.#sourceHit(), undefined, true, false)
  }

  /**
   * What the highlight is on in the current render: what lies under the
   * pointer, or the category with the same label, wherever it is now.
   */
  #sourceHit(): Hit | null {
    const source = this.#source
    const current = this.#current
    if (!source || !current) return null
    if (source.kind === 'pointer') return current.hitTest(source.x, source.y)
    const { index, label, seriesIndex } = source
    // The same place first: labels can repeat (points without a name).
    const same = index < 0 ? null : current.hitIndex(index, seriesIndex)
    if (same && isAt(same, label)) return same
    const found = indexOfLabel(current, label)
    if (found === undefined) return null
    source.index = found
    return current.hitIndex(found, seriesIndex)
  }

  /** The root svg: the content, with the plugins' hover layers and attributes. */
  #compose(content: Content<O>, size: Size): VNode {
    const config: ChartConfig<object> = this.#cfg
    const hit = this.#hit
    const under: ChildInput[] = []
    const over: ChildInput[] = []
    let attrs: Props | undefined
    for (const plugin of this.#plugins) {
      if (hit && plugin.layers) {
        const layer = plugin.layers(hit, config)
        under.push(layer.under)
        over.push(layer.over)
      }
      const extra = plugin.svgAttrs?.(config)
      if (extra) attrs = { ...attrs, ...extra }
    }
    // Hover layers only while something is highlighted (an empty list would still render).
    return composeChart(
      config,
      size,
      this.id,
      content.still,
      content.content,
      under.length ? under : undefined,
      over.length ? over : undefined,
      attrs,
      content.rtl,
    )
  }

  /** What lies at a point in chart pixels, or `null`. */
  hitTest(x: number, y: number): Hit | null {
    return this.#current?.hitTest(x, y) ?? null
  }

  /** Subscribe to an event; returns a function that unsubscribes. */
  on<K extends keyof ChartEvents>(name: K, handler: Handler<ChartEvents[K]>): () => void {
    let set = this.#handlers.get(name)
    if (!set) {
      set = new Set()
      this.#handlers.set(name, set)
    }
    set.add(handler)
    return () => {
      set.delete(handler)
    }
  }

  /** Remove the chart from the DOM and stop observing its container. */
  destroy(): void {
    if (this.#destroyed) return
    this.#destroyed = true
    if (mounted.get(this.element) === this) mounted.delete(this.element)
    cancel(this)
    clearTimeout(this.#resizeTimer)
    this.#unobserve()
    for (const plugin of this.#plugins) plugin.destroy?.()
    this.#handlers.clear()
    render(this.element, null)
  }

  /**
   * Update the highlighted hit: emit `hover` when it changed (or when
   * `force`d after new data) and re-render the hover layers in the next frame.
   */
  #setHover(hit: Hit | null, event?: PointerEvent, force = false, rerender = true): void {
    const key = hitKey(hit)
    if (!force && key === this.#hovered) {
      // The same category, elsewhere along the values: only the value under the pointer moved.
      if (
        hit?.cursor &&
        cursorValue(this.#cfg) &&
        hit.cursor.position !== this.#hit?.cursor?.position
      ) {
        this.#hit = hit
        if (rerender) this.#schedule()
      }
      return
    }
    // After a re-render, only a highlight that is still active is worth repeating.
    if (force && key === '' && this.#hovered === '') return
    this.#hovered = key
    this.#hit = hit
    this.emit('hover', event ? { hit, event } : { hit })
    if (rerender) this.#schedule()
  }

  /**
   * Keys of the hidden legend entries: what the reader chose, until the page
   * gives another `hidden` for the entry. One that is gone for now keeps its choice.
   */
  #hiddenSet(items: readonly LegendItem[]): Set<string> {
    const { type } = this.#cfg
    if (this.#toggledIn && !sameKind(this.#toggledIn, type)) this.#toggled.clear()
    this.#toggledIn = type
    const hidden = new Set<string>()
    for (const { key, hidden: own = false } of items) {
      let choice = this.#toggled.get(key)
      if (choice && choice.given !== own) {
        this.#toggled.delete(key)
        choice = undefined
      }
      if (choice ? choice.hidden : own) hidden.add(key)
    }
    return hidden
  }

  /** Suspend transitions while the container keeps resizing (see `[data-resizing]` in CSS). */
  #markResizing(): void {
    const svg = this.element.querySelector(ROOT)
    if (!svg) return
    svg.setAttribute('data-resizing', '')
    clearTimeout(this.#resizeTimer)
    this.#resizeTimer = setTimeout(() => svg.removeAttribute('data-resizing'), 200)
  }

  #schedule(): void {
    if (!this.#destroyed) schedule(this, () => this.render())
  }

  /** The `--tc-font-size` in effect on the container, in pixels (browser only). */
  #measureFontSize(): number | undefined {
    const value = Number.parseFloat(
      computed(this.element)?.getPropertyValue('--tc-font-size') ?? '',
    )
    return Number.isFinite(value) && value > 0 ? value : undefined
  }

  /** Measure the content box, matching what `ResizeObserver` reports. */
  #measure(): void {
    const el = this.element
    const style = computed(el)
    const px = (value: string | undefined) => Number.parseFloat(value ?? '') || 0
    this.#measured = {
      width: el.clientWidth - px(style?.paddingLeft) - px(style?.paddingRight),
      height: el.clientHeight - px(style?.paddingTop) - px(style?.paddingBottom),
    }
  }

  /** Call the handlers of an event (plugins emit `click`, for instance). */
  emit<K extends keyof ChartEvents>(name: K, event: ChartEvents[K]): void {
    const set = this.#handlers.get(name)
    if (set) for (const handler of set) handler(event)
  }
}
