import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, chartToString } from '../chart.ts'
import type { Interaction } from '../interaction.ts'
import { chartInteraction, findByClass, tableOf } from '../test-utils.ts'
import { type BoxplotOptions, boxplot } from './boxplot.ts'

const size = { width: 400, height: 200 }
const base: ChartConfig<BoxplotOptions> = {
  type: boxplot,
  id: 'b',
  locale: 'en-US',
  data: [
    // Quartiles 2, 3, 4; whiskers 1 and 5; 40 is an outlier.
    { name: 'Mon', values: [1, 2, 3, 4, 5, 40] },
    { name: 'Tue', min: 10, q1: 20, median: 25, q3: 30, max: 38 },
  ],
}

const render = (config: Partial<ChartConfig<BoxplotOptions>> = {}) =>
  buildChart({ ...base, ...config }, size, 'b')

const interactionOf = (config: Partial<ChartConfig<BoxplotOptions>> = {}): Interaction =>
  chartInteraction({ ...base, ...config }, size, 'b')

const texts = (interaction: Interaction, i: number) =>
  interaction.hitIndex(i)?.items.map((item) => `${item.name} ${item.text}`)

describe('boxplot', () => {
  test('draws a keyed box per group: whiskers, body, median and outliers', () => {
    const node = render()
    expect(node.attrs.class).toBe('tc-chart tc-chart-boxplot')
    const boxes = findByClass(node, 'tc-boxplot-box')
    expect(boxes.map((b) => b.key)).toEqual(['Mon', 'Tue'])
    for (const cls of ['tc-boxplot-whisker', 'tc-boxplot-body', 'tc-boxplot-median']) {
      expect(findByClass(node, cls)).toHaveLength(2)
    }
    expect(findByClass(boxes[0] ?? node, 'tc-boxplot-outlier')).toHaveLength(1)
    expect(findByClass(boxes[1] ?? node, 'tc-boxplot-outlier')).toHaveLength(0)
  })

  test('works the five numbers out from the values, with outliers past 1.5 boxes', () => {
    const data = [{ name: 'A', values: [5, 1, 3, null, 2, 4, 40] }]
    // Sorted 1 2 3 4 5 40: quartiles 2.25, 3.5, 4.75; reach 3.75, so 40 is out.
    expect(texts(interactionOf({ data }), 0)).toEqual([
      'Max 5',
      'Q3 4.75',
      'Median 3.5',
      'Q1 2.25',
      'Min 1',
    ])
    // Whiskers to the ends: no outliers.
    const minmax = { data, whiskers: 'minmax' as const }
    expect(texts(interactionOf(minmax), 0)?.[0]).toBe('Max 40')
    expect(findByClass(render(minmax), 'tc-boxplot-outlier')).toEqual([])
  })

  test('takes five numbers as they are, in any order, with given outliers', () => {
    const data = [{ name: 'A', min: 38, q1: 30, median: 25, q3: 20, max: 10, outliers: [2, 50] }]
    expect(texts(interactionOf({ data }), 0)).toEqual([
      'Max 38',
      'Q3 30',
      'Median 25',
      'Q1 20',
      'Min 10',
    ])
    expect(findByClass(render({ data }), 'tc-boxplot-outlier')).toHaveLength(2)
  })

  test('the box spans the quartiles, the median lies in it and the axis reaches the outliers', () => {
    const node = render()
    const interaction = interactionOf()
    const hit = interaction.hitIndex(1)
    const [max, q3, median, q1, min] = (hit?.items ?? []).map((item) => item.y as number)
    // Higher values are higher on the screen.
    expect(max).toBeLessThan(q3 as number)
    expect(q3).toBeLessThan(median as number)
    expect(median).toBeLessThan(q1 as number)
    expect(q1).toBeLessThan(min as number)
    // The box is drawn from one quartile to the other.
    const ys = String(findByClass(node, 'tc-boxplot-body')[1]?.attrs.d)
      .replace(/A[^A-Z]*?,0,0,1,/g, 'L')
      .match(/-?[\d.]+,-?[\d.]+/g)
      ?.map((p) => Number(p.split(',')[1])) as number[]
    expect(Math.min(...ys)).toBeCloseTo(q3 as number, 1)
    expect(Math.max(...ys)).toBeCloseTo(q1 as number, 1)
    const d = String(findByClass(node, 'tc-boxplot-median')[1]?.attrs.d)
    expect(Number(d.match(/,(-?[\d.]+)H/)?.[1])).toBeCloseTo(median as number, 1)
    // The outlier at 40 is inside the plot.
    const dot = findByClass(node, 'tc-boxplot-outlier')[0]
    expect(Number(dot?.attrs.cy)).toBeGreaterThan(0)
    expect(Number(dot?.attrs.cy)).toBeLessThan(max as number)
  })

  test('the names can be translated, and the box takes no value labels', () => {
    expect(
      interactionOf()
        .hitIndex(1)
        ?.items.filter((item) => item.marked !== null),
    ).toEqual([])
    const named = interactionOf({ names: { median: 'Mediana', max: 'Maks.' } })
    expect(named.hitIndex(1)?.items.map((item) => item.name)).toEqual([
      'Maks.',
      'Q3',
      'Mediana',
      'Q1',
      'Min',
    ])
    expect(named.hitIndex(1)?.items[0]?.color).toContain('--tc-boxplot-color')
  })

  test('a group with neither values nor five numbers has no box', () => {
    const data = [
      { name: 'A', values: [] },
      { name: 'B', min: 1, q1: 2, median: 3 },
      { name: 'C', values: [7] },
    ]
    const node = render({ data })
    expect(findByClass(node, 'tc-boxplot-box').map((b) => b.key)).toEqual(['C'])
    expect(texts(interactionOf({ data }), 2)?.[2]).toBe('Median 7')
  })

  test('lists the five numbers as a table', () => {
    const table = tableOf(base, 100)
    expect(table?.columns).toEqual(['', 'Max', 'Q3', 'Median', 'Q1', 'Min'])
    expect(table?.rows[1]).toEqual(['Tue', '38', '30', '25', '20', '10'])
  })

  test('a flat box has square corners', () => {
    const body = (values: number[]) =>
      String(findByClass(render({ data: [{ name: 'A', values }] }), 'tc-boxplot-body')[0]?.attrs.d)
    expect(body([1, 2, 3, 4, 5])).toContain('A2,2,')
    expect(body([3, 3, 3])).toContain('A0,0,')
  })

  test('renders empty, flat and junk data without NaN', () => {
    for (const data of [
      [],
      [{ name: 'a', values: [3, 3, 3] }],
      [{ name: 'a', values: 'x' }, null, 5, { values: [Number.NaN, Number.POSITIVE_INFINITY] }],
      [{ name: 'a', min: 1, q1: 1, median: 1, q3: 1, max: 1, outliers: 'x' }],
    ]) {
      const svg = chartToString({ ...base, data: data as never }, size)
      expect(svg).not.toContain('NaN')
    }
  })
})
