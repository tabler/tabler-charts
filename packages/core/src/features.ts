import type { ChartConfig, RenderContext } from './chart.ts'
import type { annotationHead, annotationLayers, annotationValues } from './charts/annotations.ts'
import type { dateLabels } from './charts/dates.ts'
import type { endLabels } from './charts/end-labels.ts'
import type { iconMark, iconRoom, iconsOf } from './charts/icons.ts'
import type { logDomain, logTicks } from './charts/log-axis.ts'
import type { patternFills } from './charts/patterns.ts'
import type { markerClip, markerPath } from './charts/point-shapes.ts'
import type { belowColor, seriesLines } from './charts/series-lines.ts'
import type { sliceLabels } from './charts/slice-labels.ts'
import type { timeAxis } from './charts/time-axis.ts'
import type {
  resolveTrends,
  scatterTrends,
  trendColumns,
  trendHits,
  trendLines,
} from './charts/trend.ts'
import type { viewWindow } from './charts/view.ts'
import type { downloadChart } from './export-chart.ts'
import type { Interaction } from './interaction.ts'
import type { ChartPlugin } from './plugin.ts'
import type { hydrate } from './render/hydrate.ts'
import type { morph } from './render/morph.ts'
import type { sweep } from './render/sweep.ts'
import type { log } from './scales/log.ts'
import type { time, timePointScale } from './scales/time.ts'
import type { Point } from './shapes/path.ts'
import type { ChildInput } from './vnode.ts'

/**
 * Optional features that chart types look up at render time. Each lives in
 * its own module (`@tabler/charts/time`…, all listed in the README) and
 * registers itself when imported; `@tabler/charts` registers all but `/export`
 * and `/zoom`, while `@tabler/charts/core` starts empty so unused code never
 * ships.
 */
export interface Features {
  /** Time scale (and the point scale over it) behind `x: { type: 'time' }`. */
  time?: { scale: typeof time; points: typeof timePointScale; axis: typeof timeAxis }
  /** Date labels behind `x: { type: 'time' }` (also registered by `@tabler/charts/candlestick`). */
  dates?: typeof dateLabels
  /** Log scale and axis behind `scale: 'log'`. */
  log?: { scale: typeof log; domain: typeof logDomain; ticks: typeof logTicks }
  /** Downsampling behind `decimate: N`: indices of the points to keep. */
  decimate?: (points: readonly Point[], threshold: number) => number[]
  /**
   * Taking over server-rendered markup node by node (without it, the server
   * svg is replaced on the first render).
   */
  hydrate?: typeof hydrate
  /** Path morphing on data updates where CSS cannot transition `d` (Safari). */
  morph?: typeof morph
  /** Arcs turning to their new angles on data updates (installed by a chart whose type has `sweep`). */
  sweep?: typeof sweep
  /** Lines and areas behind `series.type: 'line' | 'area'` in bar charts. */
  line?: { seriesLines: typeof seriesLines; belowColor: typeof belowColor }
  /** Reference lines and bands behind `annotations` in cartesian charts. */
  annotations?: {
    layers: typeof annotationLayers
    values: typeof annotationValues
    head: typeof annotationHead
  }
  /** Names and last values at the end of lines, behind `endLabels`. */
  'end-labels'?: typeof endLabels
  /**
   * Icons beside names, behind `icon` on a series, slice or ring: drawing one
   * (`mark`), the room it takes before a name, and finding a tooltip row's.
   */
  icons?: { mark: typeof iconMark; room: typeof iconRoom; of: typeof iconsOf }
  /** Names beside the slices of a pie, behind its `labels`. */
  'slice-labels'?: typeof sliceLabels
  /** Pattern fills behind `patterns` (and forced colors, with `'auto'`). */
  patterns?: typeof patternFills
  /**
   * Steps that finish a chart's rendered content (see `addPost`): point
   * shapes, value labels.
   */
  post?: PostStep
  /** Point shapes by color slot, behind `shapes`. */
  'point-shapes'?: typeof markerPath
  /** The same shapes for legend and tooltip swatches, as CSS shapes. */
  swatch?: typeof markerClip
  /**
   * Behind `view` and `zoom` in cartesian charts: the window of categories a
   * chart type draws, and what the `zoom()` plugin installs on a chart.
   */
  zoom?: { window: typeof viewWindow; install: ChartPlugin['install'] }
  /**
   * Trend lines behind `series.trend`: working them out from the options
   * (`resolve`), drawing them in cartesian (`lines`) and scatter charts, and
   * reading the named ones at a category (`read`) and in the table (`columns`).
   */
  trend?: {
    resolve: typeof resolveTrends
    lines: typeof trendLines
    scatter: typeof scatterTrends
    read: typeof trendHits
    columns: typeof trendColumns
  }
  /** Saving a chart as a file, behind the `download` menu. */
  export?: typeof downloadChart
}

export const features: Features = {}

/** Register optional features (idempotent). */
export function register(added: Features): void {
  Object.assign(features, added)
}

/**
 * Inline style that gives the swatch of a legend or tooltip entry the point
 * shape of its color slot (the stylesheet applies it when points are drawn).
 */
export type SwatchShape = (slot: number) => Record<string, string | number> | undefined

/** The swatch shapes of a chart, if it has point shapes (`shapes`, or `patterns: true`). */
export const swatchShape = (config: ChartConfig<object>): SwatchShape | undefined =>
  (config.shapes ?? config.patterns === true) ? features.swatch : undefined

/** A step that finishes rendered chart content, e.g. by adding value labels. */
export type PostStep = (
  config: ChartConfig<object>,
  content: ChildInput,
  interaction: Interaction | undefined,
  ctx: RenderContext,
) => ChildInput

const steps = /* @__PURE__ */ new Set<PostStep>()

/** Add a step that finishes rendered content, once, in the order added. */
export function addPost(step: PostStep): void {
  steps.add(step)
  features.post = (config, content, interaction, ctx) => {
    for (const each of steps) content = each(config, content, interaction, ctx)
    return content
  }
}

/** The registered feature, or a helpful error naming the import that provides it. */
export function feature<K extends keyof Features>(name: K): NonNullable<Features[K]> {
  const found = features[name]
  if (!found) {
    throw new Error(
      `@tabler/charts: Import "@tabler/charts/${name === 'dates' ? 'time' : name}" for ${name}.`,
    )
  }
  return found
}
