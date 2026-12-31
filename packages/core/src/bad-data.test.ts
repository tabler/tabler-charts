// @vitest-environment happy-dom
import { expect, test } from 'vitest'
import type { ChartConfig, ChartType } from './chart.ts'
import { Chart } from './chart-default.ts'
import { area } from './charts/area.ts'
import { bar } from './charts/bar.ts'
import { boxplot } from './charts/boxplot.ts'
import { bullet } from './charts/bullet.ts'
import { bump } from './charts/bump.ts'
import { calendar } from './charts/calendar.ts'
import { candlestick } from './charts/candlestick.ts'
import { funnel } from './charts/funnel.ts'
import { gauge } from './charts/gauge.ts'
import { heatmap } from './charts/heatmap.ts'
import { histogram } from './charts/histogram.ts'
import { line } from './charts/line.ts'
import { map } from './charts/map.ts'
import { parliament } from './charts/parliament.ts'
import { percentageBar } from './charts/percentage-bar.ts'
import { donut, pie } from './charts/pie.ts'
import { radar } from './charts/radar.ts'
import { radialBar } from './charts/radial-bar.ts'
import { rangeBar } from './charts/range-bar.ts'
import { sankey } from './charts/sankey.ts'
import { scatter } from './charts/scatter.ts'
import { slope } from './charts/slope.ts'
import { sparkline } from './charts/sparkline.ts'
import { treemap } from './charts/treemap.ts'
import { waffle } from './charts/waffle.ts'
import { waterfall } from './charts/waterfall.ts'
import { chartToString } from './core.ts'
import './annotations.ts'
import './decimate.ts'
import './line.ts'
import './log.ts'
import { flush } from './scheduler.ts'
import './time.ts'
import './trend.ts'
import './value-labels.ts'
import { world } from './maps/world.ts'
import { missingTypes } from './test-utils.ts'

/**
 * Bad input: data from users, APIs and JSON attributes is often not what the
 * types say. Every type gets junk in every slot (null, strings, NaN,
 * Infinity, objects, dates…) and broken structure (missing or extra
 * series, mismatched lengths, duplicates). A chart must never throw and
 * never write NaN, Infinity or undefined into the SVG; it draws what it can.
 * Seeded; FUZZ_ITERATIONS and FUZZ_SEED dig deeper locally.
 */
const ITERATIONS = Number(process.env.FUZZ_ITERATIONS ?? 300)
let seed = Number(process.env.FUZZ_SEED ?? 20261004)
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}
const pick = <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)] as T
const chance = (p: number) => rnd() < p

/** Values that are not finite numbers, or numbers at the edge. */
const JUNK: (() => unknown)[] = [
  () => null,
  () => undefined,
  () => Number.NaN,
  () => Number.POSITIVE_INFINITY,
  () => Number.NEGATIVE_INFINITY,
  () => -0,
  () => '42',
  () => 'abc',
  () => '',
  () => true,
  () => ({}),
  () => [],
  () => [3],
  () => 1e308,
  () => -1e308,
  () => 5e-324,
  () => new Date(0),
  () => Number.MAX_SAFE_INTEGER,
]
const junk = () => pick(JUNK)()
const num = () => (chance(0.35) ? junk() : Math.round((rnd() - 0.4) * 1000) / 10)
const text = () => (chance(0.3) ? junk() : pick(['A', 'B', 'A', 'Long name '.repeat(5), '']))
const list = <T>(make: () => T): unknown =>
  chance(0.1) ? junk() : Array.from({ length: pick([0, 1, 2, 5, 12]) }, make)
const color = () => (chance(0.5) ? undefined : chance(0.5) ? junk() : pick(['red', '#0f0', 'nope']))

/** A trend line, a list of them, or junk in their place and in their options. */
const trendLine = (): unknown =>
  chance(0.15)
    ? junk()
    : chance(0.4)
      ? pick(['linear', 'movingAverage', 'average', 'median', 'nope'])
      : {
          type: pick(['linear', 'movingAverage', 'average', 'median', junk()]),
          window: chance(0.5) ? junk() : pick([2, 3, 0, -1, 2.5, 1e9]),
          name: text(),
          color: color(),
          dash: chance(0.5) ? junk() : pick([3, '2 2', 'x;y']),
          width: num(),
        }
const trend = (): unknown => (chance(0.5) ? trendLine() : list(trendLine))

const series = (): unknown =>
  chance(0.08)
    ? junk()
    : {
        name: text(),
        values: list(num),
        color: color(),
        ...(chance(0.1) ? { hidden: junk() } : {}),
        ...(chance(0.3) ? { trend: trend() } : {}),
      }
const seriesData = (): unknown =>
  chance(0.08) ? junk() : { labels: chance(0.15) ? junk() : list(text), series: list(series) }

const entry = (): unknown =>
  chance(0.1)
    ? junk()
    : {
        date: chance(0.3)
          ? junk()
          : pick(['2026-01-05', Date.UTC(2026, 0, 9), new Date(2026, 1, 1)]),
        value: num(),
      }
const calendarData = (): unknown =>
  chance(0.08)
    ? junk()
    : chance(0.3)
      ? list(entry)
      : {
          series: list(() =>
            chance(0.1) ? junk() : { name: text(), values: list(entry), color: color() },
          ),
        }

const TYPES: [string, ChartType<object>, () => unknown][] = [
  ['line', line as ChartType<object>, seriesData],
  ['area', area as ChartType<object>, seriesData],
  ['bar', bar as ChartType<object>, seriesData],
  ['bump', bump as ChartType<object>, seriesData],
  ['heatmap', heatmap as ChartType<object>, seriesData],
  ['calendar', calendar as ChartType<object>, calendarData],
  ['radar', radar as ChartType<object>, seriesData],
  [
    'sankey',
    sankey as ChartType<object>,
    () =>
      chance(0.08)
        ? junk()
        : {
            nodes: chance(0.5)
              ? list(() => (chance(0.1) ? junk() : { name: text(), color: color() }))
              : undefined,
            links: list(() => (chance(0.1) ? junk() : { from: text(), to: text(), value: num() })),
          },
  ],
  [
    'pie',
    pie as ChartType<object>,
    () => list(() => (chance(0.1) ? junk() : { name: text(), value: num(), color: color() })),
  ],
  [
    'donut',
    donut as ChartType<object>,
    () => list(() => (chance(0.1) ? junk() : { name: text(), value: num() })),
  ],
  [
    'gauge',
    gauge as ChartType<object>,
    () => {
      const one = () =>
        chance(0.1)
          ? junk()
          : { name: text(), value: num(), max: num(), min: chance(0.3) ? num() : undefined }
      return chance(0.3) ? list(one) : one()
    },
  ],
  [
    'radial-bar',
    radialBar as ChartType<object>,
    () => list(() => (chance(0.1) ? junk() : { name: text(), value: num(), color: color() })),
  ],
  [
    'parliament',
    parliament as ChartType<object>,
    () => list(() => (chance(0.1) ? junk() : { name: text(), seats: num(), color: color() })),
  ],
  [
    'treemap',
    treemap as ChartType<object>,
    () => {
      const node = (depth: number): unknown =>
        chance(0.1)
          ? junk()
          : {
              name: text(),
              value: num(),
              color: color(),
              children: depth < 3 && chance(0.3) ? list(() => node(depth + 1)) : undefined,
            }
      return list(() => node(0))
    },
  ],
  [
    'slope',
    slope as ChartType<object>,
    () =>
      chance(0.1)
        ? junk()
        : {
            labels: list(text),
            series: list(() => ({ name: text(), values: chance(0.2) ? junk() : list(num) })),
          },
  ],
  [
    'histogram',
    histogram as ChartType<object>,
    () => {
      const values = () =>
        list(() =>
          chance(0.1) ? junk() : chance(0.1) ? { from: num(), to: num(), value: num() } : num(),
        )
      return chance(0.4)
        ? list(() => (chance(0.1) ? junk() : { name: text(), values: values(), color: color() }))
        : values()
    },
  ],
  [
    'funnel',
    funnel as ChartType<object>,
    () => list(() => (chance(0.1) ? junk() : { name: text(), value: num(), color: color() })),
  ],
  [
    'waterfall',
    waterfall as ChartType<object>,
    () =>
      list(() =>
        chance(0.1) ? junk() : { name: text(), value: num(), total: chance(0.3) ? junk() : false },
      ),
  ],
  [
    'bullet',
    bullet as ChartType<object>,
    () =>
      list(() =>
        chance(0.1)
          ? junk()
          : { name: text(), value: num(), target: num(), max: num(), color: color() },
      ),
  ],
  [
    'percentage bar',
    percentageBar as ChartType<object>,
    () => list(() => (chance(0.1) ? junk() : { name: text(), value: num(), color: color() })),
  ],
  [
    'waffle',
    waffle as ChartType<object>,
    () => list(() => (chance(0.1) ? junk() : { name: text(), value: num(), color: color() })),
  ],
  [
    'scatter',
    scatter as ChartType<object>,
    () =>
      chance(0.08)
        ? junk()
        : {
            series: list(() =>
              chance(0.08)
                ? junk()
                : {
                    name: text(),
                    points: list(() =>
                      chance(0.1)
                        ? junk()
                        : { x: num(), y: num(), r: chance(0.3) ? num() : undefined },
                    ),
                    ...(chance(0.3) ? { trend: trend() } : {}),
                  },
            ),
          },
  ],
  [
    'boxplot',
    boxplot as ChartType<object>,
    () =>
      list(() =>
        chance(0.1)
          ? junk()
          : chance(0.5)
            ? { name: text(), values: chance(0.2) ? junk() : list(num) }
            : {
                name: text(),
                min: num(),
                q1: num(),
                median: num(),
                q3: num(),
                max: num(),
                outliers: chance(0.3) ? junk() : list(num),
              },
      ),
  ],
  [
    'candlestick',
    candlestick as ChartType<object>,
    () =>
      list(() =>
        chance(0.1)
          ? junk()
          : {
              x: chance(0.3) ? junk() : pick(['2026-01-01', '2026-01-02', 'not a date']),
              open: num(),
              high: num(),
              low: num(),
              close: num(),
            },
      ),
  ],
  [
    'range bar',
    rangeBar as ChartType<object>,
    () =>
      list(() =>
        chance(0.1)
          ? junk()
          : {
              name: text(),
              from: chance(0.3) ? junk() : pick([num(), '2026-01-01', 'not a date']),
              to: chance(0.3) ? junk() : pick([num(), '2026-02-01', new Date(Number.NaN)]),
              color: color(),
            },
      ),
  ],
  ['sparkline', sparkline as ChartType<object>, () => list(num)],
  [
    'map',
    map as ChartType<object>,
    () =>
      chance(0.08)
        ? junk()
        : Object.fromEntries(
            ['PL', 'DE', 'US', 'SG', 'ZZ', '', 'toString'].map((code) => [
              chance(0.1) ? text() : code,
              num(),
            ]),
          ),
  ],
]

/** Options that change how data is read. */
const options = (name: string): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  if (name === 'bar' || name === 'line' || name === 'area') {
    if (chance(0.3)) out.stacked = pick([true, 'percent'])
    if (chance(0.2) && name === 'bar') out.orientation = 'horizontal'
  }
  if (chance(0.15)) out.y = { scale: 'log' }
  if (chance(0.25)) out.valueLabels = pick([true, { points: 'all' }, { format: junk() }])
  // Junk in the options that bound the axes, and in annotations.
  if (chance(0.15)) out.y = { ...(out.y as object), min: junk(), max: num(), ticks: junk() }
  if (chance(0.15)) {
    out.annotations = list(() =>
      chance(0.1)
        ? junk()
        : {
            y: chance(0.5) ? num() : [num(), num()],
            x: chance(0.5) ? text() : undefined,
            label: text(),
            color: color(),
          },
    )
  }
  if (chance(0.15) && name !== 'candlestick') out.x = { type: 'time' }
  if (name === 'map') {
    out.map = world
    if (chance(0.3))
      out.markers = list(() => (chance(0.1) ? junk() : { name: text(), lat: num(), lng: num() }))
  }
  return out
}

const BAD = /NaN|Infinity|undefined|\[object/

function badAttributes(svg: string): string[] {
  const out: string[] = []
  for (const [, name, value] of svg.matchAll(/ ([\w:-]+)="([^"]*)"/g)) {
    if (name !== 'aria-label' && BAD.test(value as string))
      out.push(`${name}="${(value as string).slice(0, 50)}"`)
  }
  return out
}

test('junk data never throws nor writes NaN into the svg', () => {
  const failures = new Map<string, string>()
  // With an update to other junk and a hover.
  const el = document.createElement('div')
  document.body.append(el)
  const note = (key: string, detail: string) => {
    if (!failures.has(key)) failures.set(key, detail)
  }
  for (let i = 0; i < ITERATIONS; i++) {
    for (const [name, type, make] of TYPES) {
      const data = make()
      const config = { type, data, locale: 'en-US', ...options(name) } as ChartConfig<object>
      const show = (value: unknown) =>
        JSON.stringify(value, (_, v) =>
          typeof v === 'number' && !Number.isFinite(v) ? String(v) : v,
        )?.slice(0, 300)
      const { type: _, ...rest } = config as Record<string, unknown>
      let shown = show(rest)
      let svg = ''
      try {
        svg = chartToString(config, { width: 300, height: 150 })
      } catch (error) {
        note(`${name} ssr throws ${(error as Error).message}`, shown ?? String(data))
        continue
      }
      for (const attr of badAttributes(svg))
        note(`${name} ${attr.split('=')[0]}`, `${attr} ← ${shown}`)
      // The browser path, every fourth time: happy-dom holds on to memory of
      // destroyed charts with a legend or table (Chromium does not, measured),
      // which adds up to gigabytes over thousands of charts.
      if (i % 4) continue
      el.textContent = ''
      try {
        const chart = new Chart(el, { ...config, width: 300, height: 150 })
        flush()
        const next = make()
        shown += ` → update ${show(next)}`
        chart.update({ data: next } as Partial<ChartConfig<object>>)
        flush()
        chart.highlightAt?.(150, 75)
        flush()
        for (const attr of badAttributes(el.innerHTML))
          note(`${name} dom ${attr.split('=')[0]}`, `${attr} ← ${shown}`)
        // Text: labels, the tooltip, the legend and the table.
        const words = el.textContent?.match(/NaN|Infinity|undefined|null|\[object \w+\]/)
        if (words)
          note(
            `${name} text ${words[0]}`,
            `…${el.textContent?.slice(Math.max(0, (words.index ?? 0) - 40), (words.index ?? 0) + 40)}… ← ${shown}`,
          )
        chart.destroy()
      } catch (error) {
        const at = (error as Error).stack
          ?.split('\n')
          .find((l) => l.includes('/src/'))
          ?.trim()
        note(`${name} dom throws ${(error as Error).message}`, `${at}\n    ${shown}`)
      }
    }
  }
  const report = [...failures].map(([key, detail]) => `${key}\n    ${detail}`)
  expect(report.join('\n'), `${failures.size} kinds of failure`).toBe('')
}, 300_000)

test('numeric options that are not finite count as left out', () => {
  const series = {
    labels: ['a', 'b', 'c'],
    series: [
      { name: 'A', values: [1, 2, 3] },
      { name: 'B', values: [2, 1, 3] },
    ],
  }
  const slices = [
    { name: 'a', value: 1 },
    { name: 'b', value: 2 },
  ]
  const cases: [ChartType<never>, unknown, string[]][] = [
    [line, series, ['pointRadius', 'decimate']],
    [area, series, ['pointRadius']],
    [bump, series, ['pointRadius']],
    [bar, series, ['radius', 'maxBarWidth', 'gap', 'groupPadding']],
    [radar, series, ['pointRadius', 'startAngle', 'maxSize']],
    [heatmap, series, ['min', 'max', 'gap', 'radius']],
    [
      calendar,
      [{ date: '2026-01-05', value: 1 }],
      ['min', 'max', 'mid', 'gap', 'radius', 'levels', 'weeks', 'weekStart', 'from', 'to'],
    ],
    [pie, slices, ['innerRadius', 'gap', 'cornerRadius', 'startAngle', 'maxSlices', 'maxSize']],
    [donut, slices, ['innerRadius', 'gap', 'cornerRadius', 'startAngle', 'maxSize']],
    [gauge, slices, ['max', 'startAngle', 'angle', 'thickness', 'gap', 'cornerRadius', 'maxSize']],
    [
      radialBar,
      slices,
      ['max', 'startAngle', 'angle', 'thickness', 'gap', 'cornerRadius', 'maxSize'],
    ],
    [
      parliament,
      [{ name: 'a', seats: 3 }],
      ['total', 'rows', 'startAngle', 'angle', 'innerRadius', 'gap', 'maxSize'],
    ],
    [treemap, slices, ['gap', 'radius']],
    [percentageBar, slices, ['gap', 'radius', 'maxSlices']],
    [waffle, slices, ['total', 'unit', 'columns', 'rows', 'gap', 'radius', 'maxSlices']],
    [bullet, [{ name: 'a', value: 3, target: 2 }], ['max', 'thickness', 'gap', 'radius']],
    [funnel, slices, ['radius']],
    [waterfall, slices, ['radius', 'maxBarWidth', 'groupPadding']],
    [slope, { labels: ['a', 'b'], series: [{ name: 'A', values: [1, 2] }] }, ['pointRadius']],
    [histogram, [1, 2, 2, 3, 5], ['radius', 'gap', 'bins']],
    [
      scatter,
      {
        series: [
          {
            name: 'A',
            points: [
              { x: 1, y: 2, size: 3 },
              { x: 2, y: 1, image: 'a.svg' },
            ],
          },
        ],
      },
      ['radius', 'imageSize'],
    ],
    [rangeBar, [{ name: 'a', from: 1, to: 3 }], ['radius', 'maxBarWidth', 'groupPadding']],
    [sparkline, [1, 2, 3], ['pointRadius']],
    [
      boxplot,
      [{ name: 'a', values: [1, 2, 3, 4, 40] }],
      ['maxBoxWidth', 'groupPadding', 'radius', 'outlierRadius'],
    ],
    [
      candlestick,
      [{ x: 'a', open: 1, high: 3, low: 0, close: 2 }],
      ['maxCandleWidth', 'groupPadding', 'radius'],
    ],
  ]
  const size = { width: 300, height: 150 }
  const failures: string[] = []
  for (const [type, data, own] of cases) {
    const config = { type, data, locale: 'en-US', points: 'all' } as unknown as ChartConfig<object>
    const expected = chartToString(config, size)
    // Options of the type, and the ones every chart takes.
    for (const key of [...own, 'padding', 'fontSize', 'aspectRatio', 'width', 'height']) {
      for (const value of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        const svg = chartToString({ ...config, [key]: value }, size)
        if (svg !== expected) failures.push(`${type.name} ${key}: ${value}`)
      }
    }
    const padding = { top: Number.NaN, left: 1 / 0 }
    const sides = chartToString({ ...config, padding } as ChartConfig<object>, size)
    if (badAttributes(sides).length) failures.push(`${type.name} padding sides`)
  }
  expect(failures).toEqual([])
  // A start angle beyond what a quarter turn changes used to loop for ever.
  expect(chartToString({ type: gauge, data: 30, startAngle: 1e300 }, size)).toContain('<svg')
})

test('covers every built-in chart type', () => {
  expect(missingTypes(TYPES.map(([, type]) => type))).toEqual([])
})
