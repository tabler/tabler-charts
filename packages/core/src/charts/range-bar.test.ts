import { describe, expect, test } from 'vitest'
import '../annotations.ts'
import { buildChart, type ChartConfig, chartToString } from '../chart.ts'
import type { Interaction } from '../interaction.ts'
import { rangeBar } from '../range-bar.ts'
import { chartInteraction, findByClass, tableOf } from '../test-utils.ts'
import '../time.ts'
import type { RangeBarOptions } from './range-bar.ts'

const size = { width: 600, height: 240 }
const base: ChartConfig<RangeBarOptions> = {
  type: rangeBar,
  id: 'r',
  locale: 'en-US',
  data: [
    { name: 'Research', from: '2026-01-05', to: '2026-02-10' },
    { name: 'Design', from: '2026-02-01', to: '2026-03-15' },
    { name: 'Launch', from: '2026-03-15', to: '2026-04-01' },
  ],
  x: { type: 'time', utc: true },
}
const numbers: Partial<ChartConfig<RangeBarOptions>> = {
  data: [
    { name: 'Junior', from: 40, to: 70 },
    { name: 'Senior', from: 90, to: 140 },
  ],
  x: {},
}

const render = (config: Partial<ChartConfig<RangeBarOptions>> = {}) =>
  buildChart({ ...base, ...config }, size, 'r')

const interactionOf = (config: Partial<ChartConfig<RangeBarOptions>> = {}): Interaction =>
  chartInteraction({ ...base, ...config }, size, 'r')

/** The boxes of the bars, in data order, read from the interaction. */
const boxes = (config: Partial<ChartConfig<RangeBarOptions>> = {}) => {
  const interaction = interactionOf(config)
  return Array.from({ length: interaction.count }, (_, i) => {
    const box = interaction.hitIndex(i)?.items[0]?.box
    if (!box) throw new Error('no box')
    return box
  })
}

const labels = (config: Partial<ChartConfig<RangeBarOptions>>, axis: string) =>
  findByClass(findByClass(render(config), axis)[0] ?? '', 'tc-tick').map((tick) =>
    tick.children
      .flatMap((child) => (typeof child === 'string' ? [] : child.children))
      .filter((child) => typeof child === 'string')
      .join(''),
  )

describe('range bar', () => {
  test('draws one keyed bar per range, in one color slot', () => {
    const node = render()
    expect(node.attrs.class).toBe('tc-chart tc-chart-range-bar')
    const bars = findByClass(node, 'tc-range-bar')
    expect(bars.map((bar) => bar.key)).toEqual(['Research', 'Design', 'Launch'])
    expect(bars.map((bar) => bar.attrs['data-series'])).toEqual(['Research', 'Design', 'Launch'])
    expect(bars[0]?.attrs.class).toBe('tc-bar tc-bar-horizontal tc-range-bar')
    expect(findByClass(node, 'tc-series').map((group) => group.attrs.class)).toEqual([
      'tc-series tc-series-1',
    ])
  })

  test('each range has a row of its own, top to bottom, and runs from its start to its end', () => {
    const [research, design, launch] = boxes()
    if (!research || !design || !launch) throw new Error('missing bars')
    expect(research.y).toBeLessThan(design.y)
    expect(design.y).toBeLessThan(launch.y)
    // Design starts before Research ends, and Launch starts where Design ends.
    expect(design.x).toBeGreaterThan(research.x)
    expect(design.x).toBeLessThan(research.x + research.width)
    expect(launch.x).toBeCloseTo(design.x + design.width, 5)
    // 36 days against 42 days.
    expect(research.width / design.width).toBeCloseTo(36 / 42, 5)
  })

  test('the time axis has calendar ticks and the rows their names', () => {
    // Weeks, thinned to fit.
    expect(labels({}, 'tc-axis-x')).toEqual([
      'Jan 5',
      'Jan 19',
      'Feb 2',
      'Feb 16',
      'Mar 2',
      'Mar 16',
      'Apr 6',
    ])
    expect(labels({}, 'tc-axis-y')).toEqual(['Research', 'Design', 'Launch'])
  })

  test('the time axis ends on ticks, whatever interval the width calls for', () => {
    const data = [
      { name: 'Research', from: '2026-01-05', to: '2026-02-10' },
      { name: 'Launch', from: '2026-06-10', to: '2026-06-24' },
    ]
    for (const width of [300, 440, 600, 760, 960, 1200]) {
      const interaction = chartInteraction({ ...base, data }, { width, height: 240 }, 'r')
      const area = interaction.hitIndex(0)?.area
      const node = buildChart({ ...base, data }, { width, height: 240 }, 'r')
      const lines = findByClass(findByClass(node, 'tc-grid-x')[0] ?? '', 'tc-grid-line')
      const at = lines.map((line) =>
        Number(/translateX\(([-\d.]+)px\)/.exec(String(line.attrs.style))?.[1]),
      )
      if (!area) throw new Error('missing plot')
      expect(Math.min(...at), `width ${width}`).toBeCloseTo(area.x, 1)
      expect(Math.max(...at), `width ${width}`).toBeCloseTo(area.x + area.width, 1)
    }
  })

  test('numbers run along a linear axis without the time module', () => {
    const [junior, senior] = boxes(numbers)
    if (!junior || !senior) throw new Error('missing bars')
    expect(senior.x).toBeGreaterThan(junior.x + junior.width)
    expect(junior.width / senior.width).toBeCloseTo(30 / 50, 5)
    expect(labels(numbers, 'tc-axis-x')).toEqual([
      '40',
      '50',
      '60',
      '70',
      '80',
      '90',
      '100',
      '110',
      '120',
      '130',
      '140',
    ])
  })

  test('min and max bound the axis, as dates on a time axis', () => {
    const [bar] = boxes({
      data: [{ name: 'A', from: '2026-01-11', to: '2026-01-21' }],
      x: { type: 'time', utc: true, min: '2026-01-01', max: new Date('2026-01-31') },
    })
    const { area } = interactionOf().hitIndex(0) ?? {}
    if (!bar || !area) throw new Error('missing bar')
    const plot = interactionOf({
      data: [{ name: 'A', from: '2026-01-11', to: '2026-01-21' }],
      x: { type: 'time', utc: true, min: '2026-01-01', max: new Date('2026-01-31') },
    }).hitIndex(0)?.area
    if (!plot) throw new Error('missing plot')
    expect((bar.x - plot.x) / plot.width).toBeCloseTo(10 / 30, 5)
    expect(bar.width / plot.width).toBeCloseTo(10 / 30, 5)
  })

  test('ranges with the same name share a row and keep keys of their own', () => {
    const config = {
      data: [
        { name: 'Ada', from: 0, to: 2 },
        { name: 'Grace', from: 2, to: 4 },
        { name: 'Ada', from: 4, to: 6 },
      ],
      x: {},
    }
    const [first, grace, second] = boxes(config)
    expect(second?.y).toBe(first?.y)
    expect(grace?.y).toBeGreaterThan(first?.y ?? 0)
    expect(findByClass(render(config), 'tc-range-bar').map((bar) => bar.key)).toEqual([
      'Ada',
      'Grace',
      'Ada/1',
    ])
    expect(labels(config, 'tc-axis-y')).toEqual(['Ada', 'Grace'])
  })

  test('a range given backwards is drawn the same, and one with no length still shows', () => {
    const [forwards] = boxes({ data: [{ name: 'A', from: 2, to: 8 }], x: {} })
    const [backwards] = boxes({ data: [{ name: 'A', from: 8, to: 2 }], x: {} })
    expect(backwards).toEqual(forwards)
    const [, milestone] = boxes({
      data: [
        { name: 'A', from: 0, to: 10 },
        { name: 'B', from: 5, to: 5 },
      ],
      x: {},
    })
    expect(milestone?.width).toBe(2)
  })

  test('ranges without a start or an end are left out, with their row', () => {
    const config = {
      data: [
        { name: 'A', from: '2026-01-01', to: '2026-01-10' },
        { name: 'B', from: 'soon', to: '2026-01-10' },
        { name: 'C', from: '2026-01-05', to: null as never },
      ],
    }
    expect(interactionOf(config).count).toBe(1)
    expect(labels(config, 'tc-axis-y')).toEqual(['A'])
    // Dates are no numbers: without a time axis they have no place.
    expect(interactionOf({ x: {} }).count).toBe(0)
  })

  test('renders with no data', () => {
    expect(() => chartToString({ ...base, data: [] }, size)).not.toThrow()
    expect(() => chartToString({ ...base, ...numbers, data: [] }, size)).not.toThrow()
    expect(interactionOf({ data: [] }).hitTest(300, 100)).toBeNull()
  })

  test('the pointer finds the bar under it, or the nearest one of its row', () => {
    const interaction = interactionOf()
    const [research, design] = boxes()
    if (!research || !design) throw new Error('missing bars')
    const on = interaction.hitTest(design.x + 5, design.y + design.height / 2)
    expect(on?.index).toBe(1)
    expect(on?.seriesIndex).toBe(0)
    expect(on?.label).toBe('Design')
    expect(on?.axis).toBe('y')
    expect(on?.highlight?.kind).toBe('band')
    // Beside the bar, still in its row.
    const beside = interaction.hitTest(research.x + research.width + 60, research.y + 2)
    expect(beside?.index).toBe(0)
    expect(beside?.seriesIndex).toBeUndefined()
    expect(interaction.hitTest(-50, 100)).toBeNull()
    expect(interaction.hitIndex(3)).toBeNull()
  })

  test('the tooltip reads the range, as dates or as numbers', () => {
    const item = interactionOf().hitIndex(0)?.items[0]
    expect(item?.name).toBe('Research')
    expect(item?.text).toBe('Jan 5, 2026 – Feb 10, 2026')
    expect(item?.value).toBe(36 * 24 * 60 * 60 * 1000)
    const money = interactionOf({
      ...numbers,
      x: { format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } },
    })
    expect(money.hitIndex(1)?.items[0]?.text).toBe('$90 – $140')
    const custom = interactionOf({
      x: { type: 'time', utc: true, format: (ms) => new Date(ms).toISOString().slice(5, 10) },
    })
    expect(custom.hitIndex(0)?.items[0]?.text).toBe('01-05 – 02-10')
  })

  test('a bar takes its own color and classes', () => {
    const node = render({
      data: [{ name: 'A', from: '2026-01-01', to: '2026-01-10', color: 'red', class: 'late' }],
    })
    const [bar] = findByClass(node, 'tc-range-bar')
    expect(bar?.attrs.class).toBe('tc-bar tc-bar-horizontal tc-range-bar late')
    expect(bar?.attrs.style).toBe('--tc-series-color:red')
    expect(
      interactionOf({
        data: node ? [{ name: 'A', from: 1, to: 2, color: 'red' }] : [],
        x: {},
      }).hitIndex(0)?.items[0]?.color,
    ).toBe('red')
  })

  test('annotations mark a moment across the rows, a period, or a row', () => {
    const node = render({
      annotations: [
        { x: '2026-02-20', label: 'Today' },
        { x: ['2026-03-01', '2026-03-08'], label: 'Freeze' },
        { y: 'Design' },
      ],
    })
    const [design] = boxes().slice(1)
    const area = interactionOf().hitIndex(0)?.area
    if (!design || !area) throw new Error('missing layout')
    const [moment] = findByClass(node, 'tc-annotation-line')
    // A vertical line, from the top of the plot to its bottom.
    expect(moment?.attrs.x1).toBe(moment?.attrs.x2)
    expect(moment?.attrs.y1).toBe(area.y)
    expect(moment?.attrs.y2).toBe(area.y + area.height)
    expect(Number(moment?.attrs.x1)).toBeGreaterThan(design.x)
    expect(Number(moment?.attrs.x1)).toBeLessThan(design.x + design.width)
    // The period and the row are bands.
    expect(findByClass(node, 'tc-annotation-band')).toHaveLength(2)
    expect(findByClass(node, 'tc-annotation-label').map((label) => label.children[0])).toEqual([
      'Today',
      'Freeze',
    ])
  })

  test('an annotation beyond the ranges stays in view', () => {
    const node = render({ annotations: [{ x: '2026-06-15', label: 'Deadline' }], x: base.x })
    expect(findByClass(node, 'tc-annotation-line')).toHaveLength(1)
  })

  test('right to left, the rows stand on the right and the ranges run from there', () => {
    const [research, design] = boxes({ rtl: true })
    if (!research || !design) throw new Error('missing bars')
    // Design starts later: further left.
    expect(design.x + design.width).toBeLessThan(research.x + research.width)
    expect(findByClass(render({ rtl: true }), 'tc-axis-right')).toHaveLength(1)
    // The anchor is the end the bar runs to: its left edge.
    expect(interactionOf({ rtl: true }).hitIndex(0)?.items[0]?.x).toBeCloseTo(research.x, 5)
  })

  test('the table lists every range with its start and its end', () => {
    const table = tableOf({ ...base })
    expect(table?.columns).toEqual(['', 'From', 'To'])
    expect(table?.rows).toEqual([
      ['Research', 'Jan 5, 2026', 'Feb 10, 2026'],
      ['Design', 'Feb 1, 2026', 'Mar 15, 2026'],
      ['Launch', 'Mar 15, 2026', 'Apr 1, 2026'],
    ])
    const cut = tableOf({ ...base }, 2)
    expect(cut?.rows).toHaveLength(2)
    expect(cut?.total).toBe(3)
  })

  test('the axes can be hidden and titled', () => {
    const hidden = render({ x: { type: 'time', utc: true, show: false }, y: { show: false } })
    expect(findByClass(hidden, 'tc-axis')).toHaveLength(0)
    const titled = render({
      x: { type: 'time', utc: true, title: 'Quarter' },
      y: { title: 'Phase' },
    })
    expect(findByClass(titled, 'tc-axis-title').map((title) => title.children[0])).toEqual([
      'Quarter',
      'Phase',
    ])
  })
})
