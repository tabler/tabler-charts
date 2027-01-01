import { describe, expect, test } from 'vitest'
import {
  type ChartConfig,
  type ChartType,
  chartToString,
  type RenderContext,
  type RenderResult,
} from '../chart.ts'
import { features } from '../features.ts'
import { world } from '../maps/world.ts'
import { bump } from './bump.ts'
import '../line.ts'
import '../value-labels.ts'
import { bar } from './bar.ts'
import { bullet } from './bullet.ts'
import { calendar } from './calendar.ts'
import { candlestick } from './candlestick.ts'
import { funnel } from './funnel.ts'
import { heatmap } from './heatmap.ts'
import { line } from './line.ts'
import { map } from './map.ts'
import { donut, pie } from './pie.ts'
import { sankey } from './sankey.ts'
import { scatter } from './scatter.ts'
import { treemap } from './treemap.ts'

const size = { width: 480, height: 240 }
const labels = ['Q1', 'Q2', 'Q3', 'Q4']
const series = (n: number, f = (s: number, i: number) => 20 + ((s * 7 + i * 13) % 30)) =>
  Array.from({ length: n }, (_, s) => ({ name: `S${s}`, values: labels.map((_, i) => f(s, i)) }))

interface Label {
  text: string
  x: number
  y: number
}

/** The value labels of an svg string, with their positions. */
function valueLabels(svg: string): Label[] {
  return [
    ...svg.matchAll(
      /class="tc-value-label[^"]*" style="transform:translate\(([-\d.]+)px,([-\d.]+)px\)[^>]*>([^<]*)</g,
    ),
  ].map(([, x, y, text]) => ({ text: text as string, x: Number(x), y: Number(y) }))
}

const render = (config: Record<string, unknown>) =>
  chartToString(
    { locale: 'en-US', id: 'v', valueLabels: true, ...config } as ChartConfig<object>,
    size,
  )

describe('value labels', () => {
  test('every region of a map gets its value', () => {
    const data = { PL: 5, AU: 9, US: 3 }
    expect(valueLabels(render({ type: map, map: world, data })).map((l) => l.text)).toEqual([
      '5',
      '9',
      '3',
    ])
  })

  test('the flows of a sankey get their value, not the nodes, which show theirs', () => {
    const links = [
      { from: 'A', to: 'X', value: 5 },
      { from: 'B', to: 'X', value: 2 },
    ]
    const found = valueLabels(render({ type: sankey, data: { links } }))
    expect(found.map((l) => l.text).sort()).toEqual(['2', '5'])
  })

  test('bars get their value at their end, negative ones below it', () => {
    const svg = render({
      type: bar,
      data: { labels, series: series(1, (_, i) => (i === 2 ? -15 : 10 + i * 10)) },
      y: { format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } },
    })
    const found = valueLabels(svg)
    expect(found.map((l) => l.text)).toEqual(['$10', '$20', '-$15', '$40'])
    // Bars start at the baseline (zero): positive labels sit above it, the negative one below.
    const baseline = Number(/class="tc-bar"[^>]*? d="M[\d.]+,([\d.]+)/.exec(svg)?.[1])
    const [first, , negative] = found as Label[]
    expect(first?.y).toBeLessThan(baseline)
    expect(negative?.y).toBeGreaterThan(baseline)
  })

  test('stacked segments get their value inside, when it fits', () => {
    const svg = render({
      type: bar,
      stacked: true,
      data: { labels, series: [...series(2), { name: 'tiny', values: [0.5, 0.5, 0.5, 0.5] }] },
    })
    const found = valueLabels(svg)
    // Two segments per column fit their value; the tiny ones are left out.
    expect(found).toHaveLength(8)
    expect(svg.match(/tc-value-label-inside/g)).toHaveLength(8)
  })

  test('lines label their last point by default, every point with points: all', () => {
    expect(valueLabels(render({ type: line, data: { labels, series: series(2) } }))).toHaveLength(2)
    expect(
      valueLabels(
        render({ type: line, data: { labels, series: series(1) }, valueLabels: { points: 'all' } }),
      ),
    ).toHaveLength(4)
  })

  test('slices show their share, where it fits', () => {
    const data = [
      { name: 'A', value: 70 },
      { name: 'B', value: 29 },
      { name: 'C', value: 1 },
    ]
    for (const type of [pie, donut]) {
      expect(valueLabels(render({ type, data })).map((l) => l.text)).toEqual(['70%', '29%'])
    }
  })

  test('heatmap cells and scatter points take their own formats', () => {
    const cells = valueLabels(
      render({ type: heatmap, data: { labels, series: series(2) }, format: { style: 'percent' } }),
    )
    expect(cells).toHaveLength(8)
    expect(cells[0]?.text).toBe('2,000%')
    const points = valueLabels(
      render({
        type: scatter,
        data: {
          series: [
            {
              name: 'A',
              points: [
                { x: 1, y: 3 },
                { x: 4, y: 8 },
              ],
            },
          ],
        },
        valueLabels: { points: 'all' },
      }),
    )
    expect(points.map((l) => l.text)).toEqual(['3', '8'])
  })

  test('labels never overlap, stay in the chart and keep off other marks', () => {
    let seed = 7
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }
    for (let n = 0; n < 120; n++) {
      const count = 1 + Math.floor(rnd() * 4)
      const cats = 2 + Math.floor(rnd() * 10)
      const data = {
        labels: Array.from({ length: cats }, (_, i) => `C${i}`),
        series: Array.from({ length: count }, (_, s) => ({
          name: `S${s}`,
          values: Array.from({ length: cats }, () => Math.round((rnd() - 0.2) * 1000)),
        })),
      }
      const type = [bar, line][n % 2]
      const options = {
        stacked: rnd() < 0.3,
        orientation: rnd() < 0.3 ? 'horizontal' : 'vertical',
        valueLabels: { points: 'all' },
      }
      const svg = render({ type, data, ...options })
      const found = valueLabels(svg)
      const boxes = found.map((l) => ({ ...l, w: l.text.length * 7, h: 12 }))
      boxes.forEach((a, i) => {
        expect(a.x, `${n}: ${a.text} inside`).toBeGreaterThanOrEqual(0)
        expect(a.x, `${n}: ${a.text} inside`).toBeLessThanOrEqual(size.width)
        expect(a.y).toBeGreaterThanOrEqual(0)
        expect(a.y).toBeLessThanOrEqual(size.height)
        for (const b of boxes.slice(i + 1)) {
          const apart = Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 6 || Math.abs(a.y - b.y) >= 11
          expect(apart, `${n}: ${a.text} over ${b.text}`).toBe(true)
        }
      })
    }
  })

  test('overMarks keeps the labels of a line where it crosses the bars', () => {
    // A sales chart: 30 days of bars, and a price line through the middle of them.
    const days = Array.from({ length: 30 }, (_, i) => `${i + 1}`)
    const data = {
      labels: days,
      series: [
        { name: 'Sold', values: days.map((_, i) => 40 + ((i * 37) % 60)), valueLabels: false },
        { name: 'Price', type: 'line', values: days.map((_, i) => 30 + ((i * 53) % 50)) },
      ],
    }
    const wide = (option: object) =>
      chartToString(
        // Wide bars, which leave no free place for some of the line's labels.
        {
          type: bar,
          data,
          locale: 'en-US',
          id: 'v',
          groupPadding: 0.3,
          valueLabels: option,
        } as never,
        { width: 1200, height: 320 },
      )
    const without = valueLabels(wide({ points: 'all' }))
    const over = valueLabels(wide({ points: 'all', overMarks: true }))
    expect(without.length).toBeLessThan(30)
    expect(over).toHaveLength(30)
    // The ones that had a free place keep it.
    for (const label of without) expect(over).toContainEqual(label)
    // Still not over each other.
    over.forEach((a, i) => {
      for (const b of over.slice(i + 1)) {
        expect(Math.abs(a.x - b.x) >= 10 || Math.abs(a.y - b.y) >= 11).toBe(true)
      }
    })
    // Bars keep off their neighbours either way.
    const bars = (option: object) =>
      valueLabels(render({ type: bar, data: { labels, series: series(3) }, valueLabels: option }))
    expect(bars({ overMarks: true })).toEqual(bars({}))
  })

  test('a heatmap row keeps its own labels when a row above is hidden', () => {
    const svg = render({
      type: heatmap,
      colorBy: 'series',
      valueLabels: false,
      data: {
        labels: ['x', 'y', 'z'],
        series: [
          { name: 'A', values: [1, 2, 3], hidden: true },
          { name: 'B', values: [4, 5, 6], valueLabels: true },
          { name: 'C', values: [7, 8, 9] },
        ],
      },
    })
    expect(valueLabels(svg).map((l) => l.text)).toEqual(['4', '5', '6'])
  })

  test('a series of a bump chart has its own `valueLabels` too', () => {
    const texts = (all: boolean, first?: boolean, second?: boolean) =>
      valueLabels(
        render({
          type: bump,
          valueLabels: all,
          data: {
            labels: ['a', 'b'],
            series: [
              { name: 'A', values: [71, 72], valueLabels: first },
              { name: 'B', values: [81, 82], valueLabels: second },
            ],
          },
        }),
      ).map((l) => l.text)
    expect(texts(true).sort()).toEqual(['72', '82'])
    expect(texts(true, false)).toEqual(['82'])
    expect(texts(false, true)).toEqual(['72'])
    expect(texts(false)).toEqual([])
  })

  test('a chart type of your own says how its values are labelled', () => {
    // A heatmap under another name: nothing depends on what a type is called.
    const grid = { ...heatmap, name: 'grid' }
    const data = { labels: ['a', 'b'], series: [{ name: 'r', values: [1200, 3400] }] }
    const format = { minimumFractionDigits: 1 }
    const texts = (type: object) => valueLabels(render({ type, data, format })).map((l) => l.text)
    expect(texts(grid)).toEqual(['1,200.0', '3,400.0'])
    expect(texts(grid)).toEqual(texts(heatmap))
    // Without the word of the type, a label shows what the tooltip does.
    const { valueLabels: _, ...plain } = grid
    expect(texts(plain)).toEqual(['1,200.0', '3,400.0'])
    expect(texts({ ...plain, valueLabels: { marks: 'cell', format: () => ({}) } })).toEqual([
      '1,200',
      '3,400',
    ])
  })

  test('a chart type reads its labels from its chart model', () => {
    // What `prepare()` works out is there for the type to read, as in `render()`.
    type Model = { digits: object; quiet: boolean }
    const grid = {
      ...heatmap,
      prepare: (options: object) => ({
        ...options,
        digits: { minimumFractionDigits: 2 },
        quiet: (options as { quiet?: boolean }).quiet === true,
      }),
      valueLabels: {
        marks: 'cell',
        format: (model: Model) => model.digits,
        own: (model: Model) => model.quiet,
      },
    }
    const data = { labels: ['a', 'b'], series: [{ name: 'r', values: [1200, 3400] }] }
    const texts = (config: object) =>
      valueLabels(render({ type: grid, data, ...config })).map((l) => l.text)
    expect(texts({})).toEqual(['1,200.00', '3,400.00'])
    expect(texts({ quiet: true })).toEqual([])
  })

  test('off by default and with false; on the core, only with its import', () => {
    const data = { labels, series: series(2) }
    expect(render({ type: bar, data, valueLabels: false })).not.toContain('tc-value-label')
    expect(chartToString({ type: bar, data } as ChartConfig<object>, size)).not.toContain(
      'tc-value-label',
    )
    const saved = features.post
    delete features.post
    try {
      expect(render({ type: bar, data })).not.toContain('tc-value-label')
    } finally {
      features.post = saved
    }
  })
})

describe('value labels per series', () => {
  /** The series number in the classes of each label, in order. */
  const seriesOf = (svg: string): number[] =>
    [...svg.matchAll(/class="tc-value-label tc-series tc-series-(\d+)/g)].map((m) => Number(m[1]))
  const revenue = { name: 'Revenue', values: [40, 52, 38, 61] }
  const perPax = { name: 'Per person', values: [420, 480, 390, 550], type: 'line' }

  test('series.valueLabels: true labels that series alone when the chart option is off', () => {
    const svg = render({
      type: bar,
      valueLabels: undefined,
      data: { labels, series: [revenue, { ...perPax, valueLabels: true }] },
    })
    expect(valueLabels(svg).map((l) => l.text)).toEqual(['550'])
    expect(seriesOf(svg)).toEqual([2])
  })

  test('series.valueLabels: false leaves that series out', () => {
    const svg = render({
      type: bar,
      data: { labels, series: [{ ...revenue, valueLabels: false }, perPax] },
    })
    expect(valueLabels(svg).map((l) => l.text)).toEqual(['550'])
  })

  test('each label carries the classes of its series', () => {
    const svg = render({ type: bar, data: { labels, series: series(2) } })
    const found = seriesOf(svg)
    expect(found.length).toBe(valueLabels(svg).length)
    expect(new Set(found)).toEqual(new Set([1, 2]))
  })

  test('works for scatter series, and options of the chart still apply', () => {
    const points = [
      { x: 1, y: 2 },
      { x: 2, y: 4 },
      { x: 3, y: 3 },
    ]
    const svg = render({
      type: scatter,
      valueLabels: { points: 'all' },
      data: {
        series: [
          { name: 'A', points, valueLabels: false },
          { name: 'B', points: points.map((p) => ({ ...p, y: p.y + 10 })) },
        ],
      },
    })
    expect(seriesOf(svg).every((n) => n === 2)).toBe(true)
    expect(valueLabels(svg)).toHaveLength(3)
  })

  test('values other than true and false fall back to the chart option', () => {
    const svg = render({
      type: line,
      valueLabels: undefined,
      data: { labels, series: [{ ...revenue, valueLabels: 'yes' }] },
    })
    expect(valueLabels(svg)).toHaveLength(0)
  })

  test('badges put each value in a pill of its series color, over the last point', () => {
    const svg = render({
      type: line,
      data: { labels, series: [{ name: 'Visibility', values: [15, 16, 17, 18.4] }] },
      valueLabels: { badge: true },
    })
    expect(valueLabels(svg)).toHaveLength(0)
    const badges = [
      ...svg.matchAll(
        /<g class="tc-value-badge tc-series tc-series-1" style="transform:translate\(([-\d.]+)px,([-\d.]+)px\)"><rect class="tc-value-badge-box" x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)"\/><text class="tc-value-badge-text"[^>]*>([^<]*)</g,
      ),
    ]
    expect(badges).toHaveLength(1)
    const [, , , x, y, width, height, rx, text] = (badges[0] as string[]).map((v, i) =>
      i === 8 ? v : Number(v),
    ) as number[]
    expect(text).toBe('18.4')
    // Centered on its spot, a pill: wider than tall, with round ends.
    expect(x).toBeCloseTo(-(width as number) / 2, 0)
    expect(y).toBeCloseTo(-(height as number) / 2, 0)
    expect(width).toBeGreaterThan(height as number)
    expect(rx).toBeCloseTo((height as number) / 2, 0)
  })
})

describe('value labels say what their mark shows', () => {
  const texts = (config: Record<string, unknown>) =>
    valueLabels(render(config)).map((label) => label.text)

  test('the sum of a day, in a calendar with several series', () => {
    const days = (...list: [number, number][]) =>
      list.map(([day, value]) => ({ date: `2026-01-0${day}`, value }))
    const data = {
      series: [
        { name: 'A', values: days([5, 3], [6, 1]) },
        { name: 'B', values: days([5, 4], [7, 2]) },
      ],
    }
    expect(texts({ type: calendar, data })).toEqual(['7', '1', '2'])
    expect(texts({ type: calendar, data: { series: data.series.slice(0, 1) } })).toEqual(['3', '1'])
  })

  test.each([
    ['treemap', treemap],
    ['funnel', funnel],
  ])('a %s that writes its values gets no second ones', (_, type) => {
    const data = [
      { name: 'A', value: 60 },
      { name: 'B', value: 40 },
    ]
    expect(texts({ type, data })).toEqual([])
    expect(texts({ type, data, labels: false }).length).toBeGreaterThan(0)
  })
})

describe('value labels read their mark from the hit', () => {
  const signs = { labels: ['a', 'b'], series: [{ name: 's', values: [4, -3] }] }

  /** The data end and the base of each bar, caught on their way to the labels. */
  const endsOf = (config: Record<string, unknown>) => {
    const items: {
      x: number
      y: number
      box: { x: number; y: number; width: number; height: number }
    }[] = []
    const type = {
      ...bar,
      render(options: never, ctx: RenderContext) {
        const out = (bar as ChartType<never>).render(options, ctx) as RenderResult
        for (let i = 0; i < 2; i++) items.push(out.interaction?.hitIndex(i)?.items[0] as never)
        return out
      },
    }
    return { found: valueLabels(render({ ...config, type, data: signs })), items }
  }

  describe.each(['vertical', 'horizontal'])('%s bars', (orientation) => {
    test.each([
      ['', {}, false],
      [' on a reversed axis', { min: 10, max: -10 }, false],
      [', right to left', {}, true],
      [' on a reversed axis, right to left', { min: 10, max: -10 }, true],
    ])('labels past the data end%s', (_, y, rtl) => {
      // Room past both ends, so a label never has to move in.
      const { found, items } = endsOf({ orientation, y: { min: -10, max: 10, ...y }, rtl })
      expect(found.map((l) => l.text)).toEqual(['4', '-3'])
      found.forEach((label, i) => {
        const { x, y, box } = items[i] as (typeof items)[number]
        if (orientation === 'horizontal') {
          const right = x > box.x + box.width / 2
          if (right) expect(label.x).toBeGreaterThan(box.x + box.width)
          else expect(label.x).toBeLessThan(box.x)
        } else {
          const down = y > box.y + box.height / 2
          if (down) expect(label.y).toBeGreaterThan(box.y + box.height)
          else expect(label.y).toBeLessThan(box.y)
        }
      })
    })
  })

  test('a bar on the second axis, beside a stack, is labelled past its end', () => {
    const svg = render({
      type: bar,
      stacked: true,
      y2: { min: 0, max: 60 },
      data: {
        labels: ['a'],
        series: [
          { name: 's', values: [4] },
          { name: 't', values: [6] },
          { name: 'u', values: [40], axis: 'y2' },
        ],
      },
    })
    const tops = [...svg.matchAll(/class="tc-bar[^"]*"[^>]*? d="([^"]+)"/g)].map(([, d]) =>
      Math.min(
        ...[...(d as string).matchAll(/[ML][-\d.]+,([-\d.]+)|V([-\d.]+)/g)].map((m) =>
          Number(m[1] ?? m[2]),
        ),
      ),
    )
    const [low, high, alone] = valueLabels(svg) as [Label, Label, Label]
    expect(low.y).toBeGreaterThan(tops[0] as number)
    expect(high.y).toBeGreaterThan(tops[1] as number)
    expect(alone.y).toBeLessThan(tops[2] as number)
  })

  /** The color each badge sets, `undefined` for the palette color of its series. */
  const badges = (config: Record<string, unknown>) =>
    [
      ...render({ valueLabels: { badge: true, points: 'all' }, ...config }).matchAll(
        /class="tc-value-badge [^"]*" style="transform:[^;"]*(?:;--tc-series-color:([^"]*))?"/g,
      ),
    ].map(([, color]) => color)

  test('badges take the color of the series, or of the point', () => {
    const values = [3, 5, -4]
    const data = (more: object) => ({
      labels: ['a', 'b', 'c'],
      series: [{ name: 's', values, ...more }],
    })
    const own = ['#f0f', '#f0f', '#f0f']
    expect(badges({ type: line, data: data({ color: '#f0f' }) })).toEqual(own)
    expect(badges({ type: bar, y: { min: -10, max: 10 }, data: data({ color: '#f0f' }) })).toEqual(
      own,
    )
    expect(badges({ type: line, data: data({}) })).toEqual([undefined, undefined, undefined])
    const threshold = { value: 0, color: 'red' }
    expect(badges({ type: line, data: data({ threshold }) })).toEqual([undefined, undefined, 'red'])
  })

  test('badges of a candlestick and a sankey take the color of their mark', () => {
    const candles = badges({
      type: candlestick,
      data: [{ x: 'a', open: 2, high: 9, low: 1, close: 8 }],
    })
    expect(candles.length).toBeGreaterThan(1)
    expect(new Set(candles).size).toBe(1)
    expect(candles[0]).toContain('--tc-up-color')
    const nodes = [
      { name: 'A', color: '#f0f' },
      { name: 'B', color: '#0ff' },
    ]
    const links = [
      { from: 'A', to: 'B', value: 5 },
      { from: 'B', to: 'C', value: 4 },
    ]
    const flows = badges({ type: sankey, data: { nodes, links } })
    expect(flows).toContain('#f0f')
    expect(flows).toContain('#0ff')
  })

  test('badges keep the series color where the mark is colored by value', () => {
    const cells = badges({ type: heatmap, data: { labels, series: series(1) } })
    expect(cells).toEqual([undefined, undefined, undefined, undefined])
    const tiles = [
      { name: 'A', value: 6 },
      { name: 'B', value: 4 },
    ]
    expect(badges({ type: treemap, labels: false, colorBy: 'value', data: tiles })).toEqual([
      undefined,
      undefined,
    ])
    // The target beside the bar of a bullet is in the color of the text.
    const bullets = [{ name: 'A', value: 50, max: 100, target: 80, color: '#f0f' }]
    expect(badges({ type: bullet, data: bullets })).toEqual(['#f0f', undefined])
  })
})
