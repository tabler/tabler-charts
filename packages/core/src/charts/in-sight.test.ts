/** Values past the `min` or `max` of their axis: nothing about them is drawn or placed out of the plot. */
import { describe, expect, test } from 'vitest'
import { type ChartConfig, chartToString, renderChart } from '../chart.ts'
import { hoverOverlay } from '../components/hover.ts'
import { area, bar, candlestick, line, rangeBar, scatter } from '../index.ts'
import type { Hit } from '../interaction.ts'
import { renderToString } from '../render/string.ts'
import { hitAnchor } from '../tooltip.ts'

const labels = ['a', 'b', 'c', 'd']
const values = [40, 130, 5, 60]
const y = { min: 20, max: 100 }
const base = { data: { labels, series: [{ name: 'A', values }] }, y }
const stacked = {
  ...base,
  stacked: true,
  data: {
    labels,
    series: [
      { name: 'A', values: [40, 70, 2, 30] },
      { name: 'B', values: [20, 60, 3, 30] },
    ],
  },
}
const points = values.map((v, x) => ({ x, y: v }))
const candles = [
  { x: 'a', open: 40, high: 60, low: 30, close: 50 },
  { x: 'b', open: 130, high: 150, low: 120, close: 140 },
  { x: 'c', open: 5, high: 8, low: 2, close: 4 },
  { x: 'd', open: 60, high: 90, low: 50, close: 80 },
]

const ranges = [
  { name: 'a', from: 10, to: 40 },
  { name: 'b', from: 110, to: 130 },
  { name: 'c', from: 2, to: 5 },
  { name: 'd', from: 30, to: 60 },
]

const size = { width: 420, height: 200 }
const full = (config: object) => ({ locale: 'en-US', ...config }) as ChartConfig<object>
const render = (config: object) => renderChart(full(config), size, 'i')
const hitOf = (config: object, index: number) => render(config).interaction?.hitIndex(index) as Hit
const svgOf = (config: object) => chartToString(full(config), size)

/** The same chart on an axis that runs the other way. */
const reversed = { min: y.max, max: y.min }

describe.each([
  ['line', { type: line, ...base }],
  ['area', { type: area, ...base }],
  ['stacked area', { type: area, ...stacked }],
  ['bar', { type: bar, ...base }],
  ['bar from the side', { type: bar, ...base, orientation: 'horizontal' }],
  ['right-to-left bar from the side', { type: bar, ...base, orientation: 'horizontal', rtl: true }],
  ['stacked bar', { type: bar, ...stacked }],
  ['candlestick', { type: candlestick, data: candles, y }],
  ['scatter', { type: scatter, data: { series: [{ name: 'A', points }] }, y }],
  ['range bar', { type: rangeBar, data: ranges, x: y }],
  ['right-to-left range bar', { type: rangeBar, data: ranges, x: y, rtl: true }],
  ['reversed line', { type: line, ...base, y: reversed }],
  ['reversed bar', { type: bar, ...base, y: reversed }],
  ['reversed stacked bar', { type: bar, ...stacked, y: reversed }],
  ['reversed candlestick', { type: candlestick, data: candles, y: reversed }],
  ['reversed range bar', { type: rangeBar, data: ranges, x: reversed }],
])('%s', (_, config) => {
  test.each([0, 1, 2, 3])('the hit of category %i stays in the plot', (index) => {
    const hit = hitOf(config, index)
    const { area: plot } = hit
    for (const item of hit.items) {
      expect(item.x).toBeGreaterThanOrEqual(plot.x)
      expect(item.x).toBeLessThanOrEqual(plot.x + plot.width)
      expect(item.y).toBeGreaterThanOrEqual(plot.y)
      expect(item.y).toBeLessThanOrEqual(plot.y + plot.height)
      const { box } = item
      if (!box) continue
      expect(box.x).toBeGreaterThanOrEqual(plot.x)
      expect(box.x + box.width).toBeLessThanOrEqual(plot.x + plot.width + 0.01)
      expect(box.y).toBeGreaterThanOrEqual(plot.y)
      expect(box.y + box.height).toBeLessThanOrEqual(plot.y + plot.height + 0.01)
    }
    const anchor = hitAnchor(hit)
    expect(anchor.x).toBeGreaterThanOrEqual(plot.x)
    expect(anchor.x).toBeLessThanOrEqual(plot.x + plot.width)
    expect(anchor.y).toBeGreaterThanOrEqual(plot.y)
    expect(anchor.y).toBeLessThanOrEqual(plot.y + plot.height)
    // The last of them is what the stack adds up to.
    expect(hit.items.at(-1)?.outside).toBe(index === 1 || index === 2 ? true : undefined)
  })
})

test('a value past the axis keeps its text, and gets no dot or halo', () => {
  for (const config of [
    { type: line, ...base },
    { type: scatter, data: { series: [{ name: 'A', points }] }, y },
  ]) {
    const marks = (index: number) =>
      renderToString(hoverOverlay(hitOf(config, index))).match(/<(circle|path)/g)
    expect(marks(0)).toHaveLength(1)
    expect(marks(1)).toBeNull()
    expect(marks(2)).toBeNull()
  }
  const hit = hitOf({ type: line, ...base }, 1)
  expect(hit.items[0]).toMatchObject({ value: 130, text: '130', y: hit.area.y })
})

test('a value on the very edge is in sight', () => {
  const edge = { ...base, data: { labels, series: [{ name: 'A', values: [100, 20, 99.9, 60] }] } }
  for (const index of [0, 1, 2]) {
    expect(hitOf({ type: line, ...edge }, index).items[0]).not.toHaveProperty('outside')
  }
})

test('the pointer finds no point of a scatter out of sight', () => {
  const { interaction } = render({
    type: scatter,
    data: { series: [{ name: 'A', points }] },
    y,
    x: { min: 0, max: 3 },
  })
  const below = interaction?.hitIndex(2) as Hit
  expect(interaction?.hitTest(below.x, below.area.y + below.area.height)).toBeNull()
  const seen = interaction?.hitIndex(0) as Hit
  expect(interaction?.hitTest(seen.x, seen.items[0]?.y as number)?.index).toBe(0)
})

test('a line that ends past the axis: its label starts at the edge, and nothing pulses', () => {
  const ending = (last: number) => ({
    type: line,
    data: { labels, series: [{ name: 'A', values: [40, 60, 50, last] }] },
    y,
    points: 'pulse',
    endLabels: true,
  })
  const { area: plot } = hitOf(ending(130), 0)
  for (const [last, edge] of [
    [130, plot.y],
    [5, plot.y + plot.height],
  ] as const) {
    const svg = svgOf(ending(last))
    expect(svg).toContain(`>${last}</tspan>`)
    const at = svg.match(
      /tc-end-label-text" style="transform:translate\([-\d.]+px,([-\d.]+)px/,
    )?.[1]
    expect(Number(at)).toBeCloseTo(edge, 0)
    expect(svg).not.toContain('tc-end-label-line')
    expect(svg).not.toContain('class="tc-pulse"')
  }
  expect(svgOf(ending(70))).toContain('class="tc-pulse"')
})

test('value labels: a cut bar keeps its value inside, what is out of sight has none', () => {
  const texts = (config: object) =>
    [
      ...svgOf({ valueLabels: true, ...config }).matchAll(
        /class="(tc-value-label(?: [^"]*)?)"[^>]*>([^<]*)</g,
      ),
    ].map(([, cls, text]) => (cls?.includes('inside') ? `(${text})` : text))
  expect(texts({ type: bar, ...base })).toEqual(['40', '(130)', '60'])
  expect(texts({ type: bar, ...base, orientation: 'horizontal' })).toEqual(['40', '(130)', '60'])
  const below = { ...base, data: { labels, series: [{ name: 'A', values: [-40, -99, -5, -60] }] } }
  expect(texts({ type: bar, ...below, y: { min: -80, max: -20 } })).toEqual(['-40', '(-99)', '-60'])
  expect(texts({ type: line, ...base, valueLabels: { points: 'all' } })).toEqual(['40', '60'])
})

test('the crosshair of a percent stack reads the axis as its ticks do', () => {
  for (const type of [bar, area]) {
    const config = { type, ...stacked, stacked: 'percent', y: {} }
    const { x, area: plot } = hitOf(config, 0)
    expect(render(config).interaction?.hitTest(x, plot.y + plot.height / 2)?.cursor?.text).toMatch(
      /^50(\.0+)?%$/,
    )
  }
})

describe('range bar', () => {
  const x = { min: 0, max: 10 }
  const chart = (data: object[], more: object = {}) => ({ type: rangeBar, data, x, ...more })
  const labelled = (config: object) =>
    [
      ...svgOf({ valueLabels: true, ...config }).matchAll(
        /class="tc-value-label([^"]*)" style="transform:translate\(([-\d.]+)px[^>]*>([^<]*)</g,
      ),
    ].map(([, cls, at, text]) => ({ text, at: Number(at), inside: !!cls?.includes('inside') }))

  test('a range is outside when its end is, and its label stays inside', () => {
    const config = chart([
      { name: 'A', from: 2, to: 40 },
      { name: 'B', from: -5, to: 5 },
      { name: 'C', from: 12, to: 20 },
    ])
    const { area: plot, items } = hitOf(config, 0)
    expect(items[0]).toMatchObject({ outside: true, text: '2 – 40' })
    expect(items[0]?.x).toBeCloseTo(plot.x + plot.width)
    // Cut where it starts: its end is in sight.
    expect(hitOf(config, 1).items[0]).not.toHaveProperty('outside')
    expect(hitOf(config, 1).items[0]?.box?.x).toBeCloseTo(plot.x)
    // All of it is out of sight: told at the edge, with no label.
    expect(hitOf(config, 2).items[0]).toMatchObject({ outside: true, box: { width: 0 } })
    expect(labelled(config).map(({ text, inside }) => [text, inside])).toEqual([
      ['2 – 40', true],
      ['-5 – 5', false],
    ])
  })

  test.each([
    ['left to right', {}, 1],
    ['right to left', { rtl: true }, -1],
    ['reversed', { x: { min: 10, max: 0 } }, -1],
    ['reversed, right to left', { x: { min: 10, max: 0 }, rtl: true }, 1],
  ])('%s: the hit and its label are at the end of the range', (_, more, way) => {
    const config = chart([{ name: 'A', from: 4, to: 6 }], more)
    const [item] = hitOf(config, 0).items
    const box = item?.box as { x: number; width: number }
    expect(item?.x).toBeCloseTo(way > 0 ? box.x + box.width : box.x)
    const [found] = labelled(config)
    expect(found?.inside).toBe(false)
    expect(Math.sign((found?.at as number) - (item?.x as number))).toBe(way)
  })

  test('the pointer finds a range out of sight only in a row that shows no other', () => {
    for (const data of [
      [
        { name: 'A', from: 1, to: 3 },
        { name: 'A', from: 12, to: 20 },
        { name: 'B', from: 12, to: 20 },
      ],
      [
        { name: 'A', from: 12, to: 20 },
        { name: 'A', from: 1, to: 3 },
        { name: 'B', from: 12, to: 20 },
      ],
    ]) {
      const { interaction } = render(chart(data))
      const { area: plot, y: first } = hitOf(chart(data), 0)
      const right = plot.x + plot.width - 5
      expect(interaction?.hitTest(right, first as number)?.items[0]?.text).toBe('1 – 3')
      const second = interaction?.hitIndex(2)?.y as number
      const hidden = interaction?.hitTest(right, second)
      expect(hidden?.items[0]).toMatchObject({ text: '12 – 20', outside: true })
      expect(hidden?.x).toBeCloseTo(plot.x + plot.width)
      // The keyboard walks them all.
      expect(interaction?.count).toBe(3)
    }
  })
})
