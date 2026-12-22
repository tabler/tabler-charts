import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, chartToString } from '../chart.ts'
import type { Interaction } from '../interaction.ts'
import { chartInteraction, findByClass, tableOf } from '../test-utils.ts'
import { type WaterfallOptions, waterfall } from './waterfall.ts'

const size = { width: 400, height: 200 }
const base: ChartConfig<WaterfallOptions> = {
  type: waterfall,
  id: 'w',
  locale: 'en-US',
  data: [
    { name: 'Revenue', value: 100, total: true },
    { name: 'Costs', value: -60 },
    { name: 'Grants', value: 20 },
    { name: 'Profit', total: true },
  ],
}

const render = (config: Partial<ChartConfig<WaterfallOptions>> = {}) =>
  buildChart({ ...base, ...config }, size, 'w')

const interactionOf = (config: Partial<ChartConfig<WaterfallOptions>> = {}): Interaction =>
  chartInteraction({ ...base, ...config }, size, 'w')

/** Where a bar starts and ends along the value axis: the y of its `M` and of its far edge. */
const span = (d: unknown): [number, number] => {
  // (Without the radii and flags of the arcs at the rounded end.)
  const points =
    String(d)
      .replace(/A[^A-Z]*?,0,0,[01],/g, 'L')
      .match(/-?[\d.]+,-?[\d.]+/g) ?? []
  const ys = points.map((p) => Number(p.split(',')[1]))
  const from = ys[0] as number
  const far = ys.reduce((a, b) => (Math.abs(b - from) > Math.abs(a - from) ? b : a), from)
  return [from, far]
}

describe('waterfall', () => {
  test('draws a keyed bar per step: totals, and changes up and down', () => {
    const node = render()
    expect(node.attrs.class).toBe('tc-chart tc-chart-waterfall')
    const bars = findByClass(node, 'tc-waterfall-bar')
    expect(bars.map((b) => b.key)).toEqual(['Revenue', 'Costs', 'Grants', 'Profit'])
    expect(bars.map((b) => b.attrs.class)).toEqual([
      'tc-waterfall-bar tc-waterfall-total',
      'tc-waterfall-bar tc-waterfall-down',
      'tc-waterfall-bar tc-waterfall-up',
      'tc-waterfall-bar tc-waterfall-total',
    ])
  })

  test('each change starts where the bar before ended, and totals start from zero', () => {
    const [revenue, costs, grants, profit] = findByClass(render(), 'tc-waterfall-bar').map((b) =>
      span(b.attrs.d),
    ) as [[number, number], [number, number], [number, number], [number, number]]
    // Revenue 0 → 100, costs 100 → 40, grants 40 → 60, profit 0 → 60.
    expect(costs[0]).toBeCloseTo(revenue[1], 1)
    expect(grants[0]).toBeCloseTo(costs[1], 1)
    expect(profit[0]).toBeCloseTo(revenue[0], 1)
    expect(profit[1]).toBeCloseTo(grants[1], 1)
    // Up is up on the screen.
    expect(costs[1]).toBeGreaterThan(costs[0])
    expect(grants[1]).toBeLessThan(grants[0])
  })

  test('the axis covers every level the running total passes, below zero too', () => {
    const data = [
      { name: 'a', value: 10 },
      { name: 'b', value: -30 },
      { name: 'c', value: 5 },
    ]
    const node = render({ data })
    const ticks = findByClass(findByClass(node, 'tc-axis-y')[0] ?? node, 'tc-tick-label').map((t) =>
      Number(t.children.join('').replace('−', '-')),
    )
    expect(Math.min(...ticks)).toBeLessThanOrEqual(-20)
    expect(Math.max(...ticks)).toBeGreaterThanOrEqual(10)
  })

  test('connectors lead from the end of a bar to the next one, unless turned off', () => {
    const node = render()
    const bars = findByClass(node, 'tc-waterfall-bar').map((b) => span(b.attrs.d))
    const connectors = findByClass(node, 'tc-waterfall-connector')
    expect(connectors.map((c) => c.key)).toEqual(['to-Costs', 'to-Grants', 'to-Profit'])
    const level = (d: unknown) => Number(String(d).match(/,(-?[\d.]+)H/)?.[1])
    expect(level(connectors[0]?.attrs.d)).toBeCloseTo(bars[0]?.[1] ?? 0, 1)
    expect(level(connectors[2]?.attrs.d)).toBeCloseTo(bars[2]?.[1] ?? 0, 1)
    expect(findByClass(render({ connectors: false }), 'tc-waterfall-connector')).toEqual([])
  })

  test('the tooltip reads a change with its sign and the running total', () => {
    const interaction = interactionOf()
    expect(interaction.count).toBe(4)
    const texts = (i: number) =>
      interaction.hitIndex(i)?.items.map((item) => `${item.name} ${item.text}`)
    expect(texts(0)).toEqual(['Total 100'])
    expect(texts(1)).toEqual(['Change -60', 'Total 40'])
    expect(texts(2)).toEqual(['Change +20', 'Total 60'])
    expect(texts(3)).toEqual(['Total 60'])
    expect(interaction.hitIndex(1)?.title).toBe('Costs')
    // Swatches take the color of the bar.
    expect(interaction.hitIndex(1)?.items[0]?.color).toContain('--tc-negative-color')
    expect(interaction.hitIndex(2)?.items[0]?.color).toContain('--tc-up-color')
    expect(interaction.hitIndex(3)?.items[0]?.color).toContain('--tc-waterfall-total-color')
    // The names can be translated.
    const named = interactionOf({ changeName: 'Zmiana', totalName: 'Razem' })
    expect(named.hitIndex(1)?.items.map((item) => item.name)).toEqual(['Zmiana', 'Razem'])
  })

  test('one value is written per bar: the change, or the total', () => {
    const interaction = interactionOf()
    const written = (i: number) =>
      interaction
        .hitIndex(i)
        ?.items.filter((item) => item.marked !== null)
        .map((item) => item.text)
    expect(written(0)).toEqual(['100'])
    expect(written(1)).toEqual(['-60'])
    expect(written(3)).toEqual(['60'])
    expect(interaction.hitIndex(1)?.items[0]?.box?.height).toBeGreaterThan(0)
  })

  test('a change without a value has no bar and leaves the total as it is', () => {
    const data = [
      { name: 'a', value: 10 },
      { name: 'b', value: null },
      { name: 'c', value: 5 },
      { name: 'sum', total: true },
    ]
    const node = render({ data })
    expect(findByClass(node, 'tc-waterfall-bar').map((b) => b.key)).toEqual(['a', 'c', 'sum'])
    expect(findByClass(node, 'tc-waterfall-connector').map((c) => c.key)).toEqual(['to-sum'])
    expect(interactionOf({ data }).hitIndex(3)?.items[0]?.text).toBe('15')
  })

  test('lists the changes and the running total as a table', () => {
    const table = tableOf(base, 100)
    expect(table?.columns).toEqual(['', 'Change', 'Total'])
    expect(table?.rows[1]).toEqual(['Costs', '-60', '40'])
    expect(table?.rows[3]?.[2]).toBe('60')
  })

  test('renders empty, flat and junk data without NaN', () => {
    for (const data of [
      [],
      [{ name: 'a', value: 0 }],
      [{ name: 'a', total: true }],
      [null, 5, { name: 'a', value: 'x' }, { value: Number.POSITIVE_INFINITY }],
    ]) {
      const svg = chartToString({ ...base, data: data as never }, size)
      expect(svg).not.toContain('NaN')
    }
  })
})
