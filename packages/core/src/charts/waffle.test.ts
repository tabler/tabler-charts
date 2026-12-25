import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, chartToString } from '../chart.ts'
import { chartInteraction, findByClass, highlightOf, tableOf } from '../test-utils.ts'
import { type WaffleOptions, waffle } from './waffle.ts'

const size = { width: 400, height: 200 }
const data = [
  { name: 'Chrome', value: 58 },
  { name: 'Safari', value: 24, color: '#2fb344' },
  { name: 'Other', value: 18 },
]
type Config = Partial<ChartConfig<WaffleOptions>>
const base: ChartConfig<WaffleOptions> = { type: waffle, data, id: 'w', locale: 'en-US' }

const render = (config: Config = {}) => buildChart({ ...base, ...config }, size, 'w')
const interactionOf = (config: Config = {}) => chartInteraction({ ...base, ...config }, size, 'w')

/** Cells of each part, in data order. */
const counts = (config: Config = {}) =>
  findByClass(render(config), 'tc-series').map((g) => findByClass(g, 'tc-waffle-cell').length)
const empty = (config: Config) => findByClass(render(config), 'tc-waffle-cell-empty').length
/** The places of all cells, in the order they fill the grid. */
const places = (config: Config = {}) =>
  findByClass(render(config), 'tc-waffle-cell').map((cell) => ({
    x: Number(cell.attrs.x),
    y: Number(cell.attrs.y),
    size: Number(cell.attrs.width),
  }))
const values = (...list: number[]) => list.map((value, i) => ({ name: `P${i}`, value }))

describe('waffle', () => {
  test('a cell for each percent, in palette slots', () => {
    const node = render()
    expect(node.attrs.class).toBe('tc-chart tc-chart-waffle')
    const groups = findByClass(node, 'tc-series')
    expect(groups.map((g) => g.attrs.class)).toEqual([
      'tc-series tc-series-1',
      'tc-series tc-series-2',
      'tc-series tc-series-3',
    ])
    expect(groups[1]?.attrs.style).toBe('--tc-series-color:#2fb344')
    expect(counts()).toEqual([58, 24, 18])
    expect(empty({})).toBe(0)
  })

  test('fills rows from the foot, each from the start side', () => {
    const cells = places()
    const [first, second] = cells
    const above = cells[10]
    // A square grid in the middle of the chart, 20 pixels to a cell and its gap.
    expect(first).toEqual({ x: 101.5, y: 181.5, size: 17 })
    expect(second).toEqual({ x: 121.5, y: 181.5, size: 17 })
    expect(above).toEqual({ x: 101.5, y: 161.5, size: 17 })
    expect(places({ rtl: true })[0]).toEqual({ x: 281.5, y: 181.5, size: 17 })
  })

  test('rounding always fills the grid: the largest fractions take the cells left', () => {
    expect(counts({ data: values(1, 1, 1) })).toEqual([34, 33, 33])
    expect(counts({ data: values(284, 412, 284) })).toEqual([29, 42, 29])
    expect(counts({ data: values(29, 71) })).toEqual([29, 71])
    // Less than half a percent may get no cell.
    expect(counts({ data: values(999, 1) })).toEqual([100, 0])
  })

  test('a total past the sum leaves empty cells, a smaller one changes nothing', () => {
    expect(counts({ data: values(37), total: 100 })).toEqual([37])
    expect(empty({ data: values(37), total: 100 })).toBe(63)
    expect(empty({ total: 10 })).toBe(0)
    expect(interactionOf({ data: values(37), total: 100 }).hitIndex(0)?.items[0]?.text).toBe(
      '37 (37%)',
    )
  })

  test('a unit sets what a cell counts, and the rows follow', () => {
    const config = { data: values(284, 412, 284), unit: 10 }
    expect(counts(config)).toEqual([29, 41, 28])
    expect(places(config)[0]?.size).toBe(17)
    expect(new Set(places({ data: values(200), unit: 10 }).map((cell) => cell.y)).size).toBe(2)
    // More rows than needed leave room, so two charts can share a cell size.
    expect(places({ ...config, rows: 20 })[0]?.size).toBe(7)
    expect(places({ ...config, rows: 2 })[0]?.size).toBe(17)
    // A unit larger than the whole still shows one cell, a tiny one stops at a limit.
    expect(counts({ data: values(3), unit: 10 })).toEqual([1])
    expect(counts({ data: values(1e9), unit: 1 })).toEqual([5000])
  })

  test('columns, rows, gap and radius', () => {
    expect(counts({ columns: 20, rows: 5 })).toEqual([58, 24, 18])
    expect(counts({ columns: 5, rows: 5 })).toEqual([15, 6, 4])
    expect(places({ gap: 0 })[0]?.size).toBe(20)
    // A gap never takes more than half of the room.
    expect(places({ gap: 500 })[0]?.size).toBe(10)
    const [cell] = findByClass(render({ radius: 99 }), 'tc-waffle-cell')
    expect(cell?.attrs.rx).toBe(8.5)
  })

  test('hidden parts give their cells to the others; with a unit the cells keep their size', () => {
    const hide = data.map((part, i) => (i === 0 ? { ...part, hidden: true } : part))
    expect(counts({ data: hide })).toEqual([57, 43])
    expect(counts({ data: hide, unit: 1 })).toEqual([24, 18])
    expect(places({ data: hide, unit: 1 })[0]).toEqual(places({ unit: 1 })[0])
  })

  test('groups the smallest parts past maxSlices', () => {
    const config = { data: values(50, 30, 12, 8), maxSlices: 3 }
    expect(counts(config)).toEqual([50, 30, 20])
    expect(findByClass(render(config), 'tc-series')[2]?.attrs['data-series']).toBe('Others')
  })

  test('hit testing finds the part of the cell under the pointer', () => {
    const interaction = interactionOf()
    expect(interaction.count).toBe(3)
    expect(interaction.hitTest(110, 190)?.items[0]?.text).toBe('58 (58%)')
    const hit = interaction.hitTest(290, 90)
    expect(hit?.items[0]).toMatchObject({ name: 'Safari', color: '#2fb344', x: 290, y: 90 })
    expect(hit?.index).toBe(1)
    expect(interaction.hitTest(90, 100)).toBeNull()
    expect(interaction.hitTest(310, 100)).toBeNull()
    expect(interaction.hitTest(110, 201)).toBeNull()
    expect(interactionOf({ rtl: true }).hitTest(290, 190)?.index).toBe(0)
    // Empty cells and parts without a cell answer nothing.
    expect(interactionOf({ data: values(37), total: 100 }).hitTest(290, 10)).toBeNull()
    expect(interactionOf({ data: values(999, 1) }).count).toBe(1)
  })

  test('the highlight outlines the cells of the part, in one row or over several', () => {
    // 58 cells: five full rows and eight more.
    expect(highlightOf(interactionOf().hitIndex(0), 'halo')?.d).toBe(
      'M100,200H300V100H260V80H100V180H100Z',
    )
    const one = interactionOf({ data: values(4, 3, 93) }).hitIndex(1)
    expect(highlightOf(one, 'halo')?.d).toBe('M180,200H240V180H180Z')
  })

  test('legend and table', () => {
    expect(waffle.legend?.(waffle.prepare?.({ data }) as never)).toEqual([
      { key: 'Chrome', name: 'Chrome', index: 0 },
      { key: 'Safari', name: 'Safari', index: 1, color: '#2fb344' },
      { key: 'Other', name: 'Other', index: 2 },
    ])
    expect(tableOf({ type: waffle, data }, 1000)).toEqual({
      columns: ['', 'Value', 'Share'],
      rows: [
        ['Chrome', '58', '58%'],
        ['Safari', '24', '24%'],
        ['Other', '18', '18%'],
      ],
    })
  })

  test('nothing to show: an empty grid, or with a unit no cells', () => {
    for (const config of [{ data: [] }, { data: values(0, -4) }]) {
      expect(empty(config)).toBe(100)
      expect(empty({ ...config, unit: 10 })).toBe(0)
      expect(chartToString({ ...base, ...config }, size)).not.toMatch(/NaN|Infinity/)
    }
    const none = chartToString({ ...base, padding: 500 }, size)
    expect(none).not.toMatch(/NaN|Infinity|width="-/)
  })
})
