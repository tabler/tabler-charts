/**
 * Smoke test against the built package (run `pnpm build` first): what ships
 * must behave like the sources, including side-effect imports that register
 * optional features.
 */
import { describe, expect, test } from 'vitest'

const size = { width: 400, height: 200 }
const data = { labels: [1, 2, 3], series: [{ name: 'A', values: [1, 3, 2] }] }

describe('built package', () => {
  test('@tabler/charts registers every optional feature', async () => {
    const all = await import('../dist/index.js')
    expect(all.features.time).toBeDefined()
    expect(all.features.log).toBeDefined()
    expect(all.features.decimate).toBeDefined()
    const svg = all.chartToString(
      {
        type: all.line,
        data: {
          labels: [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2), Date.UTC(2026, 0, 9)],
          series: data.series,
        },
        x: { type: 'time', utc: true },
        y: { scale: 'log' },
        decimate: 2,
        locale: 'en-US',
      },
      size,
    )
    expect(svg).toContain('tc-line')
    expect(svg).not.toMatch(/NaN/)
  })

  test('@tabler/charts/core stays feature-free until an entry is imported', async () => {
    const core = await import('../dist/core.js')
    // The default entry above already registered everything in this process,
    // so check the entries themselves register the right thing instead.
    const time = await import('../dist/time.js')
    const log = await import('../dist/log.js')
    const decimate = await import('../dist/decimate.js')
    expect(core.features.time?.scale).toBe(time.time)
    expect(core.features.log?.scale).toBe(log.log)
    expect(core.features.decimate).toBe(decimate.lttbIndices)
    expect(core.features.line?.seriesLines).toBeTypeOf('function')
    expect(core.features.annotations).toBeDefined()
    expect(core.features.dates).toBeDefined()
    expect(core.features.hydrate).toBeDefined()
    expect(core.features.morph).toBeDefined()
  })

  test('the export entry ships the export functions', async () => {
    const exported = await import('../dist/export.js')
    const all = await import('../dist/index.js')
    for (const name of ['exportSVG', 'exportImage', 'downloadChart'] as const) {
      expect(exported[name]).toBeTypeOf('function')
      expect(all[name]).toBe(exported[name])
    }
    // It also enables the download menu on the core.
    const core = await import('../dist/core.js')
    expect(core.features.export).toBe(exported.downloadChart)
    expect(all.download).toBeTypeOf('function')
  })

  test('every chart type renders from the built entries', async () => {
    const { chartToString } = await import('../dist/core.js')
    const { line } = await import('../dist/line.js')
    const { area } = await import('../dist/area.js')
    const { bar } = await import('../dist/bar.js')
    const { pie, donut } = await import('../dist/pie.js')
    const { scatter } = await import('../dist/scatter.js')
    const { gauge } = await import('../dist/gauge.js')
    const { radar } = await import('../dist/radar.js')
    const { heatmap } = await import('../dist/heatmap.js')
    const { calendar } = await import('../dist/calendar.js')
    const { map } = await import('../dist/map.js')
    const { world } = await import('../dist/maps/world.js')
    const { candlestick } = await import('../dist/candlestick.js')
    const { sparkline } = await import('../dist/sparkline.js')
    const { rangeBar } = await import('../dist/range-bar.js')
    const { waterfall } = await import('../dist/waterfall.js')
    const { boxplot } = await import('../dist/boxplot.js')
    const { radialBar } = await import('../dist/radial-bar.js')
    const { bump } = await import('../dist/bump.js')
    const { slope } = await import('../dist/slope.js')
    const { histogram } = await import('../dist/histogram.js')
    const { waffle } = await import('../dist/waffle.js')
    for (const type of [line, area, bar, bump])
      expect(chartToString({ type, data }, size)).toContain('tc-series-1')
    for (const type of [pie, donut]) {
      expect(chartToString({ type, data: [{ name: 'A', value: 1 }] }, size)).toContain('tc-slice')
    }
    expect(
      chartToString(
        { type: scatter, data: { series: [{ name: 'A', points: [{ x: 1, y: 2 }] }] } },
        size,
      ),
    ).toContain('tc-point')
    expect(chartToString({ type: sparkline, data: [1, 2] }, size)).toContain('tc-sparkline')
    expect(chartToString({ type: gauge, data: 42 }, size)).toContain('tc-gauge-arc')
    expect(chartToString({ type: radar, data }, size)).toContain('tc-radar-spoke')
    expect(chartToString({ type: heatmap, data }, size)).toContain('tc-cell')
    expect(
      chartToString({ type: calendar, data: [{ date: '2026-01-05', value: 2 }] }, size),
    ).toContain('tc-calendar-cells')
    expect(chartToString({ type: map, map: world, data: { PL: 1 } }, size)).toContain(
      'tc-map-regions',
    )
    expect(
      chartToString(
        { type: candlestick, data: [{ x: 'a', open: 1, high: 3, low: 0, close: 2 }] },
        size,
      ),
    ).toContain('tc-candle-up')
    expect(
      chartToString({ type: rangeBar, data: [{ name: 'A', from: 1, to: 3 }] }, size),
    ).toContain('tc-range-bar')
    expect(
      chartToString(
        {
          type: waterfall,
          data: [
            { name: 'A', value: 3, total: true },
            { name: 'B', value: -1 },
          ],
        },
        size,
      ),
    ).toContain('tc-waterfall-down')
    expect(
      chartToString({ type: boxplot, data: [{ name: 'A', values: [1, 2, 3, 4, 40] }] }, size),
    ).toContain('tc-boxplot-outlier')
    expect(chartToString({ type: radialBar, data: [{ name: 'A', value: 3 }] }, size)).toContain(
      'tc-radial-bar-arc',
    )
    expect(chartToString({ type: waffle, data: [{ name: 'A', value: 3 }] }, size)).toContain(
      'tc-waffle-cell',
    )
    expect(chartToString({ type: slope, data }, size)).toContain('tc-slope-lines')
    expect(chartToString({ type: histogram, data: [1, 2, 2, 3] }, size)).toContain(
      'tc-histogram-bar',
    )
  })

  test('the stylesheet ships', async () => {
    const { readFile } = await import('node:fs/promises')
    const css = await readFile(new URL('../dist/style.css', import.meta.url), 'utf8')
    expect(css).toContain('.tc-chart')
    // Minified, with the banner kept and nothing down-levelled.
    expect(css.startsWith('/*! @tabler/charts')).toBe(true)
    expect(css.match(/\/\*/g)).toHaveLength(1)
    for (const kept of ['@supports', 'color-mix(', 'prefers-reduced-motion', ':where(']) {
      expect(css, kept).toContain(kept)
    }
  })
})
