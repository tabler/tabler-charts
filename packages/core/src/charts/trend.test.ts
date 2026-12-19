import { describe, expect, test } from 'vitest'
import { describeHit } from '../a11y.ts'
import { buildChart, type ChartConfig, chartModel } from '../chart.ts'
import { chartInteraction, findByClass, tableOf } from '../test-utils.ts'
import { tooltipContent } from '../tooltip.ts'
import '../decimate.ts'
import '../log.ts'
import '../time.ts'
import '../trend.ts'
import '../zoom.ts'
import type { VNode } from '../vnode.ts'
import { type AreaOptions, area } from './area.ts'
import { type BarOptions, bar } from './bar.ts'
import { type Series, TRENDS } from './cartesian.ts'
import { type LineOptions, line } from './line.ts'
import { type ScatterOptions, scatter } from './scatter.ts'
import { average, linearRegression, median, movingAverage, trendSpecs } from './trend.ts'

const size = { width: 400, height: 200 }
const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
const values = [10, 20, 15, 30, 25, 40]

const lineOf = (
  series: Partial<Series> | Partial<Series>[],
  more: Partial<ChartConfig<LineOptions>> = {},
): ChartConfig<LineOptions> => ({
  type: line,
  id: 't',
  locale: 'en-US',
  ...more,
  data: {
    labels: more.data?.labels ?? labels,
    series: [series].flat().map((s, i) => ({ name: `S${i + 1}`, values, ...s })),
  },
})
/** A config with the series named in `names` hidden. */
const hide = <C extends { data: { series: readonly { name: string }[] } }>(
  config: C,
  names: string[],
): C => ({
  ...config,
  data: {
    ...config.data,
    series: config.data.series.map((s) => (names.includes(s.name) ? { ...s, hidden: true } : s)),
  },
})
const draw = <O extends object>(config: ChartConfig<O>, hidden?: string[]) =>
  buildChart(hidden ? hide(config as never, hidden) : config, size, 't')
const trends = (node: VNode) => findByClass(node, 'tc-trend')
/** The points of a path, as `[x, y]` pairs. */
const pointsOf = (node: VNode | undefined): [number, number][] =>
  [...String(node?.attrs.d).matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [
    Number(m[1]),
    Number(m[2]),
  ])
/** The trend values a chart works out for its series `index`. */
const worked = (config: object, index = 0) =>
  (chartModel(config as ChartConfig<object>) as LineOptions).data.series[index]?.[TRENDS]

describe('linearRegression', () => {
  test('fits a line through the points', () => {
    expect(
      linearRegression([
        [0, 1],
        [1, 3],
        [2, 5],
      ]),
    ).toEqual({ slope: 2, intercept: 1, r2: 1 })
    const fit = linearRegression(values.map((v, i) => [i, v]))
    expect(fit?.slope).toBeCloseTo(5.143, 3)
    expect(fit?.intercept).toBeCloseTo(10.476, 3)
    expect(fit?.r2).toBeCloseTo(0.7935, 4)
  })

  test('skips points that are missing or not numbers', () => {
    const junk = [null, undefined, [Number.NaN, 1], [1, Number.POSITIVE_INFINITY], 'x', [2]]
    expect(linearRegression([[0, 0], ...(junk as never[]), [2, 4]])).toEqual({
      slope: 2,
      intercept: 0,
      r2: 1,
    })
  })

  test('has no line through fewer than two points, or points at one x', () => {
    expect(linearRegression([])).toBeNull()
    expect(linearRegression([[1, 2]])).toBeNull()
    expect(
      linearRegression([
        [3, 1],
        [3, 9],
      ]),
    ).toBeNull()
    expect(linearRegression('junk' as never)).toBeNull()
  })

  test('a level line fits flat values fully', () => {
    expect(
      linearRegression([
        [0, 4],
        [5, 4],
      ]),
    ).toEqual({ slope: 0, intercept: 4, r2: 1 })
  })

  test('keeps its precision over timestamps', () => {
    const day = 864e5
    const start = Date.UTC(2026, 0, 1)
    const fit = linearRegression([0, 1, 2, 3].map((i) => [start + i * day, 10 + 2 * i]))
    expect((fit?.slope ?? 0) * day).toBeCloseTo(2, 6)
    expect((fit?.intercept ?? 0) + (fit?.slope ?? 0) * (start + 3 * day)).toBeCloseTo(16, 6)
  })
})

describe('movingAverage', () => {
  test('averages the last values, from the first whole window', () => {
    expect(movingAverage([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4])
  })

  test('defaults to a window of seven', () => {
    const out = movingAverage([1, 2, 3, 4, 5, 6, 7, 8])
    expect(out).toEqual([null, null, null, null, null, null, 4, 5])
    expect(movingAverage([1, 2, 3], 0)).toEqual([null, null, null])
    expect(movingAverage([1, 2, 3, 4, 5, 6, 7], 'x' as never)[6]).toBe(4)
  })

  test('rounds the window down', () => {
    expect(movingAverage([2, 4, 6], 2.9)).toEqual([null, 3, 5])
  })

  test('skips gaps: a window averages what it has, or is a gap', () => {
    expect(movingAverage([1, null, 3, null, null, 6], 2)).toEqual([null, 1, 3, 3, null, 6])
    expect(movingAverage([Number.NaN, 4, undefined, 8] as never, 2)).toEqual([null, 4, 4, 8])
  })

  test('a window longer than the values has no average', () => {
    expect(movingAverage([1, 2, 3], 5)).toEqual([null, null, null])
  })
})

describe('average and median', () => {
  test('of the values that are numbers', () => {
    expect(average([1, 2, null, 6])).toBe(3)
    expect(median([5, 1, null, 3])).toBe(3)
    expect(median([4, 1, 3, 2])).toBe(2.5)
    expect(median([7])).toBe(7)
  })

  test('nothing without values', () => {
    expect(average([])).toBeNull()
    expect(median([null, undefined])).toBeNull()
    expect(average('junk' as never)).toBeNull()
  })

  test('stay finite over the largest values', () => {
    expect(average([1e300, 1e300, 1e300])).toBeCloseTo(1e300, -290)
    expect(median([1e300, 1e300])).toBeCloseTo(1e300, -290)
  })
})

describe('trendSpecs', () => {
  test('reads a type, options, or a list of them', () => {
    expect(trendSpecs('linear')).toEqual([{ type: 'linear' }])
    expect(trendSpecs({ type: 'movingAverage' })).toEqual([{ type: 'movingAverage', window: 7 }])
    expect(trendSpecs(['average', { type: 'median', name: 'Median', width: 3 }])).toEqual([
      { type: 'average' },
      { type: 'median', name: 'Median', width: 3 },
    ])
  })

  test('leaves out what names no type, and options of the wrong kind', () => {
    expect(trendSpecs(undefined)).toEqual([])
    expect(trendSpecs(['cubic', null, 7, {}, { type: 'toString' }, true])).toEqual([])
    expect(
      trendSpecs({ type: 'linear', name: 5, color: {}, dash: [], width: Number.NaN, window: 3 }),
    ).toEqual([{ type: 'linear' }])
    expect(trendSpecs({ type: 'movingAverage', window: -4 })).toEqual([
      { type: 'movingAverage', window: 7 },
    ])
  })
})

describe('series.trend', () => {
  test('nothing without it', () => {
    expect(trends(draw(lineOf({})))).toEqual([])
  })

  test('draws the line of best fit, from the first point to the last', () => {
    const node = draw(lineOf({ trend: 'linear' }))
    const [path] = trends(node)
    expect(path?.attrs.class).toBe('tc-trend tc-trend-linear')
    const ends = pointsOf(path)
    const series = pointsOf(findByClass(node, 'tc-line')[0])
    expect(ends).toHaveLength(2)
    expect(ends[0]?.[0]).toBeCloseTo(series[0]?.[0] ?? 0, 1)
    expect(ends[1]?.[0]).toBeCloseTo(series.at(-1)?.[0] ?? 0, 1)
    // It rises (y runs down the screen).
    expect(ends[1]?.[1]).toBeLessThan(ends[0]?.[1] ?? 0)
    expect(worked(lineOf({ trend: 'linear' }))?.[0]?.values[0]).toBeCloseTo(10.476, 3)
  })

  test('a moving average starts at the first whole window', () => {
    const config = lineOf({ trend: { type: 'movingAverage', window: 3 } })
    expect(worked(config)?.[0]?.values).toEqual([null, null, 15, 65 / 3, 70 / 3, 95 / 3])
    const [path] = trends(draw(config))
    expect(path?.attrs.class).toBe('tc-trend tc-trend-moving-average')
    expect(pointsOf(path)).toHaveLength(4)
  })

  test('the average and the median are level lines', () => {
    const node = draw(lineOf({ trend: ['average', 'median'] }))
    const [mean, mid] = trends(node).map(pointsOf)
    expect(mean?.[0]?.[1]).toBe(mean?.[1]?.[1])
    expect(mid?.[0]?.[1]).toBe(mid?.[1]?.[1])
    const config = lineOf({ trend: ['average', 'median'] })
    const [meanAt, midAt] = worked(config)?.map((t) => t.values[0]) ?? []
    expect(meanAt).toBeCloseTo(70 / 3, 9)
    expect(midAt).toBe(22.5)
  })

  test('several lines keep their order and their keys', () => {
    const paths = trends(
      draw(lineOf({ trend: ['linear', 'linear', { type: 'movingAverage', window: 2 }] })),
    )
    expect(paths.map((p) => p.key)).toEqual(['linear-0', 'linear-1', 'movingAverage-2'])
  })

  test('stands in the color slot of its series and takes its own look', () => {
    const node = draw(
      lineOf([
        {},
        {
          color: '#f00',
          trend: { type: 'linear', color: '#0f0', dash: 2, width: 3, class: 'mine' },
        },
      ]),
    )
    const group = findByClass(node, 'tc-trends')[0]?.children[0] as VNode | undefined
    expect(group?.attrs.class).toBe('tc-series tc-series-2')
    expect(group?.attrs.style).toContain('--tc-series-color:#f00')
    const [path] = trends(node)
    expect(path?.attrs.class).toBe('tc-trend tc-trend-linear mine')
    expect(path?.attrs.style).toBe(
      '--tc-series-color:#0f0;--tc-trend-dash:2px;--tc-trend-width:3px',
    )
  })

  test('unsafe colors and dashes cannot inject CSS', () => {
    const [path] = trends(
      draw(lineOf({ trend: { type: 'linear', color: 'red;background:url(x)', dash: '1;x:y' } })),
    )
    expect(path?.attrs.style ?? '').not.toMatch(/url|x:y/)
  })

  test('hides with its series', () => {
    const config = lineOf([{ trend: 'linear' }, { trend: 'average' }])
    expect(trends(draw(config))).toHaveLength(2)
    const shown = trends(draw(config, ['S1']))
    expect(shown).toHaveLength(1)
    expect(shown[0]?.attrs.class).toContain('tc-trend-average')
  })

  test('skips gaps, and runs between the first and last value', () => {
    const config = lineOf({ values: [null, 10, null, 30, 20, null], trend: ['linear', 'average'] })
    const [fit, mean] = worked(config) ?? []
    expect(fit?.values[0]).toBeNull()
    expect(fit?.values[5]).toBeNull()
    expect(fit?.values[1]).toBeCloseTo(12.857, 3)
    expect(mean?.values).toEqual([null, 20, 20, 20, 20, null])
  })

  test('nothing to draw: too few values, a window past the end, a type that is none', () => {
    for (const series of [
      { values: [5, null, null], trend: 'linear' },
      { values: [null, null], trend: ['linear', 'average', 'median', 'movingAverage'] },
      { values: [1, 2, 3], trend: { type: 'movingAverage', window: 9 } },
      { trend: 'quadratic' },
      { trend: { window: 3 } },
      { trend: 42 },
    ]) {
      const config = lineOf(series as Partial<Series>)
      expect(worked(config)).toBeUndefined()
      expect(trends(draw(config))).toEqual([])
    }
  })

  test('takes no part in the scale of the value axis', () => {
    const plain = lineOf({ values: [0, 0, 0, 0, 0, 100] })
    const ticks = (config: ChartConfig<LineOptions>) =>
      findByClass(draw(config), 'tc-axis-label').map((n) => n.children.join(''))
    expect(
      ticks({ ...plain, data: lineOf({ values: [0, 0, 0, 0, 0, 100], trend: 'linear' }).data }),
    ).toEqual(ticks(plain))
  })

  test('not for a series in a stack, but for one on the second axis beside it', () => {
    const stacked = lineOf([{ trend: 'linear' }, { trend: 'linear', axis: 'y2' }], {
      stacked: true,
    })
    expect(worked(stacked, 0)).toBeUndefined()
    expect(worked(stacked, 1)).toHaveLength(1)
    expect(trends(draw(stacked))).toHaveLength(1)
  })

  test('follows the axis of its series', () => {
    const config = (axis: 'y' | 'y2') =>
      lineOf([{ values: [1000, 2000, 3000, 4000, 5000, 6000] }, { trend: 'average', axis }])
    const y = (axis: 'y' | 'y2') => pointsOf(trends(draw(config(axis)))[0])[0]?.[1] ?? 0
    // On its own axis the average of 10…40 is mid-plot, on the shared one at the bottom.
    expect(y('y2')).toBeLessThan(y('y') - 40)
  })

  test('on a time axis the fit follows the dates, not their order', () => {
    const day = 864e5
    const start = Date.UTC(2026, 0, 1)
    // Values that rise by one a day, with a gap of days between the labels.
    const days = [0, 1, 2, 10]
    const config = lineOf(
      { values: days.map((d) => d + 5), trend: 'linear' },
      {
        x: { type: 'time', utc: true },
        data: { labels: days.map((d) => start + d * day), series: [] },
      },
    )
    const fit = worked(config)?.[0]?.values ?? []
    days.forEach((d, i) => {
      expect(fit[i]).toBeCloseTo(d + 5, 6)
    })
    // By order alone the same values do not lie on a line.
    const byOrder = worked(lineOf({ values: days.map((d) => d + 5), trend: 'linear' }))?.[0]
    expect(byOrder?.values[3]).not.toBeCloseTo(15, 1)
  })

  test('on a log axis the line bends: it is drawn through every category', () => {
    const config = lineOf(
      { values: [1, 10, 100, 1000, 10, 1], trend: 'linear' },
      { y: { scale: 'log' } },
    )
    const points = pointsOf(trends(draw(config))[0])
    expect(points.length).toBeGreaterThan(2)
    // Zero and below have no place on a log axis: nor has a fit that falls there.
    const falling = lineOf(
      { values: [1000, 1, 1, 1, 1, 1], trend: 'linear' },
      { y: { scale: 'log' } },
    )
    for (const [, y] of pointsOf(trends(draw(falling))[0])) expect(Number.isFinite(y)).toBe(true)
  })

  test('is worked out from all the values, whatever the view shows', () => {
    const config = lineOf({ trend: ['linear', { type: 'movingAverage', window: 3 }] })
    const whole = worked(config)
    const zoomed = worked({ ...config, view: { start: 3, end: 5 } })
    expect(zoomed?.[0]?.values).toEqual(whole?.[0]?.values.slice(3, 6))
    // A moving average has its whole window behind the first category in view.
    expect(zoomed?.[1]?.values).toEqual([65 / 3, 70 / 3, 95 / 3])
  })

  test('is the same with decimation', () => {
    const many = Array.from({ length: 400 }, (_, i) => Math.sin(i / 9) * 20 + i / 4)
    const config = (decimate?: number) =>
      lineOf({ values: many, trend: 'linear' }, {
        decimate,
        data: { labels: many.map((_, i) => i), series: [] },
      } as never)
    expect(trends(draw(config(50)))[0]?.attrs.d).toBe(trends(draw(config()))[0]?.attrs.d)
  })

  test('area charts draw it too', () => {
    const config: ChartConfig<AreaOptions> = { ...lineOf({ trend: 'linear' }), type: area }
    expect(trends(draw(config))).toHaveLength(1)
  })
})

describe('series.trend on a long series', () => {
  // More values than a call takes arguments: nothing may spread them.
  const long = Array.from({ length: 200_000 }, (_, i) => (i % 97) + (i % 4) / 4)
  const config = (trend: Series['trend']) =>
    lineOf({ values: long, trend }, { data: { labels: long.map((_, i) => i), series: [] } })

  test('works every trend line out', () => {
    const lines = worked(config(['linear', 'movingAverage', 'average', 'median']))
    expect(lines).toHaveLength(4)
    for (const line of lines ?? []) expect(line.values).toHaveLength(long.length)
    expect(lines?.[0]?.digits).toBe(3)
  })

  test('draws them', () => {
    const node = draw(config(['linear', 'average']))
    expect(trends(node)).toHaveLength(2)
  })
})

describe('series.trend in bar charts', () => {
  const barOf = (
    series: Partial<Series>[],
    more: Partial<ChartConfig<BarOptions>> = {},
  ): ChartConfig<BarOptions> => ({ ...(lineOf(series) as object), type: bar, ...more }) as never

  test('runs through the middle of the categories', () => {
    const node = draw(barOf([{ trend: 'linear' }]))
    const ends = pointsOf(trends(node)[0])
    const area = findByClass(node, 'tc-series-list')[0]
    expect(area).toBeDefined()
    expect(ends).toHaveLength(2)
    expect(ends[0]?.[0]).toBeGreaterThan(40)
    expect(ends[1]?.[1]).toBeLessThan(ends[0]?.[1] ?? 0)
  })

  test('has a casing under it, in the same look, so it shows on the bars', () => {
    const node = draw(barOf([{ trend: { type: 'linear', width: 3 } }]))
    const [casing] = findByClass(node, 'tc-trend-casing')
    const [path] = trends(node)
    expect(casing?.attrs.d).toBe(path?.attrs.d)
    expect(casing?.attrs.style).toBe('--tc-trend-width:3px')
    expect(casing?.key).toBe('linear-0-casing')
    // Lines and points have nothing to be lost on.
    expect(findByClass(draw(lineOf({ trend: 'linear' })), 'tc-trend-casing')).toEqual([])
  })

  test('sideways with horizontal bars', () => {
    const ends = pointsOf(
      trends(draw(barOf([{ trend: 'linear' }], { orientation: 'horizontal' })))[0],
    )
    // Values run along x: the line goes right as the categories go down.
    expect(ends[1]?.[0]).toBeGreaterThan(ends[0]?.[0] ?? 0)
    expect(ends[1]?.[1]).toBeGreaterThan(ends[0]?.[1] ?? 0)
  })

  test('not for stacked bars, but for the line over them', () => {
    const config = barOf(
      [{ trend: 'linear' }, { trend: 'linear' }, { type: 'line', trend: 'average' }],
      {
        stacked: true,
      },
    )
    expect(worked(config, 0)).toBeUndefined()
    expect(worked(config, 1)).toBeUndefined()
    expect(worked(config, 2)).toHaveLength(1)
  })
})

describe('named trend lines', () => {
  const config = lineOf([
    { trend: { type: 'movingAverage', window: 3, name: '3-month average' } },
    {
      values: [1, 2, 3, 4, 5, 6],
      color: '#abc',
      trend: ['linear', { type: 'average', name: 'Mean' }],
    },
  ])

  test('are read at a category, where they have a value', () => {
    const interaction = chartInteraction(config, size)
    expect(interaction.hitIndex(0)?.trends).toEqual([
      { name: 'Mean', seriesIndex: 1, value: 3.5, text: '3.5', color: '#abc' },
    ])
    expect(interaction.hitIndex(2)?.trends?.map((t) => `${t.name} ${t.text}`)).toEqual([
      '3-month average 15',
      'Mean 3.5',
    ])
    // The marks of the chart are its series alone.
    expect(interaction.hitIndex(2)?.items).toHaveLength(2)
  })

  test('not without a name, nor for a hidden series', () => {
    expect(chartInteraction(lineOf({ trend: 'linear' }), size).hitIndex(1)?.trends).toBeUndefined()
    const hidden = chartInteraction(hide(config, ['S2']), size)
    expect(hidden.hitIndex(2)?.trends?.map((t) => t.name)).toEqual(['3-month average'])
  })

  test('are formatted like the values of their series', () => {
    const percent = { ...config, y: { format: (v: number) => `${v.toFixed(1)} %` } }
    expect(chartInteraction(percent, size).hitIndex(2)?.trends?.[0]?.text).toBe('15.0 %')
  })

  test('get a tooltip row under their series', () => {
    const hit = chartInteraction(config, size).hitIndex(2)
    if (!hit) throw new Error('no hit')
    const rows = findByClass(tooltipContent(hit), 'tc-tooltip-item')
    expect(rows.map((row) => findByClass(row, 'tc-tooltip-name')[0]?.children[0])).toEqual([
      'S1',
      '3-month average',
      'S2',
      'Mean',
    ])
    expect(rows.map((row) => String(row.attrs.class).includes('tc-tooltip-trend'))).toEqual([
      false,
      true,
      false,
      true,
    ])
    expect(new Set(rows.map((row) => row.key)).size).toBe(4)
    expect(rows[3]?.attrs.class).toContain('tc-series-2')
  })

  test('are announced with their series', () => {
    const interaction = chartInteraction(config, size)
    expect(describeHit(interaction.hitIndex(2) as never)).toBe(
      'Mar: S1 15, S2 3, 3-month average 15, Mean 3.5',
    )
    expect(describeHit(interaction.hitIndex(2, 0) as never)).toBe('Mar: S1 15, 3-month average 15')
  })

  test('get a column of the data table after their series', () => {
    const table = tableOf(config)
    expect(table?.columns).toEqual(['', 'S1', '3-month average', 'S2', 'Mean'])
    expect(table?.rows[0]).toEqual(['Jan', '10', '–', '1', '3.5'])
    expect(table?.rows[2]).toEqual(['Mar', '15', '15', '3', '3.5'])
    expect(tableOf(config, undefined, new Set(['S1']))?.columns).toEqual(['', 'S2', 'Mean'])
  })

  test('are read with one decimal more than the values of their series', () => {
    const read = (values: number[]) =>
      chartInteraction(lineOf({ values, trend: { type: 'average', name: 'Mean' } }), size).hitIndex(
        0,
      )?.trends?.[0]?.value
    expect(read([1, 1, 2])).toBe(1.3)
    expect(read([0.25, 0.5, 0.5])).toBe(0.417)
    expect(read([1e300, 1e300, 1e299])).toBeCloseTo(7e299, -297)
  })

  test('follow the view', () => {
    const zoomed = { ...config, view: { start: 2, end: 3 } }
    expect(tableOf(zoomed)?.rows).toEqual([
      ['Mar', '15', '15', '3', '3.5'],
      ['Apr', '30', '21.7', '4', '3.5'],
    ])
  })
})

describe('trend in scatter charts', () => {
  const points = [
    { x: 1, y: 2 },
    { x: 2, y: 4 },
    { x: 3, y: 6 },
    { x: 5, y: 10 },
  ]
  const scatterOf = (
    series: object,
    more: Partial<ChartConfig<ScatterOptions>> = {},
  ): ChartConfig<ScatterOptions> => ({
    type: scatter,
    id: 't',
    locale: 'en-US',
    data: { series: [{ name: 'A', points, ...series }] },
    ...more,
  })

  test('nothing without it', () => {
    expect(trends(draw(scatterOf({})))).toEqual([])
  })

  test('draws the line of best fit through the points, from the lowest x to the highest', () => {
    const node = draw(scatterOf({ trend: 'linear' }))
    const [path] = trends(node)
    const ends = pointsOf(path)
    expect(ends).toHaveLength(2)
    // The points lie on a line: it runs through the first and the last of them.
    const dots = pointsOf(findByClass(node, 'tc-dots')[0])
    const xs = dots.map((p) => p[0])
    expect(ends[0]?.[0]).toBeGreaterThanOrEqual(Math.min(...xs) - 1)
    expect(ends[1]?.[0]).toBeLessThanOrEqual(Math.max(...xs) + 9)
    expect(ends[1]?.[1]).toBeLessThan(ends[0]?.[1] ?? 0)
    expect(path?.attrs.class).toBe('tc-trend tc-trend-linear')
  })

  test('stands over the points of every series, with a casing to show on them', () => {
    const node = draw({
      ...scatterOf({ trend: 'linear' }),
      data: {
        series: [
          { name: 'A', points, trend: 'linear' },
          { name: 'B', points },
        ],
      },
    })
    const list = findByClass(node, 'tc-series-list')[0]
    const layer = list?.children.at(-1) as VNode
    expect(layer.attrs.class).toBe('tc-trends')
    expect((layer.children[0] as VNode).attrs.class).toBe('tc-series tc-series-1')
    expect(findByClass(layer, 'tc-trend-casing')).toHaveLength(1)
    // No layer without a line.
    expect(findByClass(draw(scatterOf({})), 'tc-trends')).toEqual([])
  })

  test('only a line of best fit, in its own look', () => {
    const node = draw(
      scatterOf({
        trend: ['average', 'movingAverage', { type: 'linear', color: '#0f0', width: 2 }],
      }),
    )
    const paths = trends(node)
    expect(paths).toHaveLength(1)
    expect(paths[0]?.attrs.style).toBe('--tc-series-color:#0f0;--tc-trend-width:2px')
  })

  test('hides with its series, and has no line through one x or over categories', () => {
    expect(trends(draw(scatterOf({ trend: 'linear' }), ['A']))).toEqual([])
    const column = [
      { x: 2, y: 1 },
      { x: 2, y: 5 },
    ]
    expect(trends(draw(scatterOf({ trend: 'linear', points: column })))).toEqual([])
    const named = points.map((p) => ({ ...p, x: `c${p.x}` }))
    expect(trends(draw(scatterOf({ trend: 'linear', points: named })))).toEqual([])
  })

  test('bends along a log axis', () => {
    const node = draw(scatterOf({ trend: 'linear' }, { x: { scale: 'log' } }))
    expect(pointsOf(trends(node)[0]).length).toBeGreaterThan(2)
  })
})

describe('without the trend feature', () => {
  test('the option draws nothing and breaks nothing', async () => {
    const { features } = await import('../features.ts')
    const kept = features.trend
    delete features.trend
    try {
      const config = lineOf({ trend: { type: 'linear', name: 'Trend' } })
      expect(trends(draw(config))).toEqual([])
      expect(tableOf(config)?.columns).toEqual(['', 'S1'])
      expect(chartInteraction(config, size).hitIndex(0)?.trends).toBeUndefined()
      expect(trends(draw({ ...config, type: bar } as never))).toEqual([])
    } finally {
      if (kept) features.trend = kept
    }
  })
})
