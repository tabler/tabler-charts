/** A dashboard page: four stat tiles on top, a wide and a narrow chart panel below. */
import { sparkline } from '@tabler/charts'
import { chart, el } from './dom.ts'
import { type AnyConfig, definePage, type ScreenshotPage } from './page.ts'

export interface Tile {
  name: string
  value: string
  /** A muted line under the value. */
  note: string
  /** Colors the note: good news or bad news. */
  trend?: 'up' | 'down'
  data: readonly number[]
  /** Defaults to `'line'`. */
  variant?: 'line' | 'area' | 'bar'
  color: string
}

export interface Panel {
  title: string
  config: AnyConfig
  /** Inline CSS variables on the chart container. */
  style?: Record<string, string>
}

export interface Dashboard extends Pick<ScreenshotPage, 'title' | 'subtitle'> {
  tiles: readonly Tile[]
  main: Panel
  side: Panel
  /** Hover the main chart: a point as fractions of its width and height. */
  hover?: { x: number; y: number }
}

export function dashboard({ title, subtitle, tiles, main, side, hover }: Dashboard) {
  return definePage({
    title,
    ...(subtitle && { subtitle }),
    width: 896,
    // The sparklines of the tiles come first.
    ...(hover && { hover: { ...hover, chart: tiles.length } }),
    render(body) {
      const row = el('div', 'tiles')
      row.style.setProperty('--columns', String(tiles.length))
      for (const tile of tiles) {
        const variant = tile.variant ?? 'line'
        const box = el('div', 'tile')
        const note = el('div', 'tile-change', tile.note)
        if (tile.trend) note.dataset.trend = tile.trend
        box.append(el('div', 'tile-label', tile.name), el('div', 'tile-value', tile.value), note)
        chart(
          box,
          {
            type: sparkline,
            variant,
            markers: variant === 'bar' ? 'none' : 'minmax',
            height: 36,
            name: tile.name,
            data: tile.data,
          },
          { '--tc-color-1': tile.color },
        )
        row.append(box)
      }

      const panels = el('div', 'panels')
      for (const [panel, aspectRatio] of [
        [main, 2.15],
        [side, 1.05],
      ] as const) {
        const box = el('div', 'panel')
        box.append(el('div', 'panel-title', panel.title))
        chart(box, { title: panel.title, aspectRatio, ...panel.config }, panel.style)
        panels.append(box)
      }
      body.append(row, panels)
    },
  })
}

export const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0)
export const mean = (values: readonly number[]): number => sum(values) / values.length
export const last = (values: readonly number[]): number => values.at(-1) as number

/** A number as the tiles write it: `1,284`, or `12.4` with one digit. */
export const num = (value: number, digits = 0): string =>
  value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })

/** A signed change in percent: `+12.4%`, `−2.3%`. */
export const change = (from: number, to: number): string => {
  const percent = (to / from - 1) * 100
  return `${percent < 0 ? '−' : '+'}${num(Math.abs(percent), 1)}%`
}

/** `count` days from a UTC date, as timestamps. */
export const daysFrom = (start: number, count: number): number[] =>
  Array.from({ length: count }, (_, day) => start + day * 86_400_000)

/** A timestamp as `Nov 26`. */
export const shortDate = (label: string | number | Date): string =>
  new Date(label).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
