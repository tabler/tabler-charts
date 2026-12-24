import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, chartLabel, resolveLegend } from '../chart.ts'
import { chartInteraction, findByClass, tableOf } from '../test-utils.ts'
import type { VNode } from '../vnode.ts'
import { type SlopeOptions, slope } from './slope.ts'

const size = { width: 400, height: 240 }
const base: ChartConfig<SlopeOptions> = {
  type: slope,
  id: 's',
  locale: 'en-US',
  data: {
    labels: ['2019', '2024'],
    series: [
      { name: 'Chrome', values: [58, 65] },
      { name: 'Firefox', values: [9, 3] },
      { name: 'Edge', values: [4, 4] },
    ],
  },
}
const render = (config: Partial<ChartConfig<SlopeOptions>> = {}) =>
  buildChart({ ...base, ...config }, size, 's')
const at = (config: Partial<ChartConfig<SlopeOptions>> = {}) =>
  chartInteraction({ ...base, ...config }, size, 's')

const textOf = (node: VNode): string =>
  node.children.map((c) => (typeof c === 'string' ? c : textOf(c))).join(' ')
/** The labels on each side of the plot, from left to right: their texts and places. */
const labels = (node: VNode) =>
  findByClass(node, 'tc-end-labels').map((side) =>
    findByClass(side, 'tc-end-label-text').map((text) => {
      const [, x, y] = /translate\((-?[\d.]+)px,(-?[\d.]+)px/.exec(String(text.attrs.style)) ?? []
      return { text: textOf(text), x: Number(x), y: Number(y), anchor: text.attrs['text-anchor'] }
    }),
  )
const sideTexts = (node: VNode) => labels(node).map((side) => side.map((l) => l.text).sort())
const lines = (node: VNode) => findByClass(node, 'tc-line').map((l) => String(l.attrs.d))

describe('slope', () => {
  test('draws a straight line per series, with dots, and no value axis', () => {
    const node = render()
    expect(lines(node)).toHaveLength(3)
    for (const d of lines(node)) expect(d).toMatch(/^M[\d.]+,[\d.]+L[\d.]+,[\d.]+$/)
    expect(findByClass(node, 'tc-point')).toHaveLength(6)
    expect(findByClass(node, 'tc-axis-y')).toHaveLength(0)
    expect(findByClass(node, 'tc-tick-label').map(textOf)).toEqual(['2019', '2024'])
    expect(findByClass(render({ pointRadius: 0 }), 'tc-point')).toHaveLength(0)
  })

  test('writes the first value before each line, the last one and the name after it', () => {
    expect(sideTexts(render())).toEqual([
      ['4', '58', '9'],
      ['Chrome 65', 'Edge 4', 'Firefox 3'],
    ])
    const [start = [], end = []] = labels(render())
    for (const label of start) expect([label.anchor, label.x < 200]).toEqual(['end', true])
    for (const label of end) expect([label.anchor, label.x > 200]).toEqual(['start', true])
  })

  test('labels of lines that end close together are moved apart, inside the chart', () => {
    for (const side of labels(render())) {
      const ys = side.map((l) => l.y).sort((a, b) => a - b)
      ys.slice(1).forEach((y, i) => {
        expect(y - (ys[i] as number)).toBeGreaterThanOrEqual(15)
      })
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(7.5)
    }
  })

  test('change: in the unit of the values, as a share, or in its own format', () => {
    expect(sideTexts(render({ change: true }))[1]).toEqual([
      'Chrome 65 ▲ 7',
      'Edge 4 0',
      'Firefox 3 ▼ 6',
    ])
    expect(sideTexts(render({ change: { percent: true } }))[1]).toContain('Firefox 3 ▼ 66.7%')
    expect(sideTexts(render({ change: { format: (v) => `${v} pts` } }))[1]).toContain(
      'Chrome 65 ▲ 7 pts',
    )
  })

  test('no share of a first value of zero, and no float noise', () => {
    const one = (values: number[]) => ({ series: [{ name: 'A', values }] })
    expect(sideTexts(render({ data: one([0, 5]), change: { percent: true } }))[1]).toEqual(['A 5'])
    const format = (v: number) => String(v)
    expect(sideTexts(render({ data: one([0.1, 0.3]), change: { format } }))[1]).toEqual([
      'A 0.3 ▲ 0.2',
    ])
  })

  test('highlight: the other lines and labels step back; unknown names change nothing', () => {
    const muted = (highlight: SlopeOptions['highlight']) =>
      findByClass(render({ highlight } as never), 'tc-slope-muted').length
    // Two lines, with a label at both of their ends.
    expect(muted('Chrome')).toBe(6)
    expect(muted(['Chrome', 'Edge'])).toBe(3)
    expect(muted(['Nobody'])).toBe(0)
    expect(muted([])).toBe(0)
  })

  test('hovering picks a whole line, with a row per moment and its change', () => {
    const interaction = at({ change: true })
    expect(interaction.count).toBe(3)
    const chrome = interaction.hitIndex(0)
    expect(chrome?.title).toBe('Chrome')
    expect(chrome?.items.map((i) => [i.name, i.text])).toEqual([
      ['2019', '58'],
      ['2024', '65'],
      ['Change', '+7'],
    ])
    expect(at({ change: true }).hitIndex(1)?.items[2]?.text).toBe('−6')
    expect(chrome?.highlight?.kind).toBe('line')
    const [a, b] = chrome?.items ?? []
    const middle = [((a?.x ?? 0) + (b?.x ?? 0)) / 2, ((a?.y ?? 0) + (b?.y ?? 0)) / 2] as const
    expect(interaction.hitTest(middle[0], middle[1] + 10)?.title).toBe('Chrome')
    // Far from every line.
    expect(interaction.hitTest(middle[0], middle[1] + 60)).toBeNull()
  })

  test('a label past the end of the lines picks its line', () => {
    for (const rtl of [false, true]) {
      const sides = labels(render({ rtl }))
      const names = sides.find((side) => side.some((l) => l.text.includes('Firefox'))) ?? []
      const label = names.find((l) => l.text.includes('Firefox'))
      expect(at({ rtl }).hitTest(label?.x ?? 0, label?.y ?? 0)?.title).toBe('Firefox')
    }
  })

  test('takes three moments, breaks at a gap and leaves out a line without values', () => {
    const data = {
      labels: ['a', 'b', 'c'],
      series: [
        { name: 'Whole', values: [1, 5, 3] },
        { name: 'Gap', values: [2, null, 4] },
        { name: 'Late', values: [null, 2, 6] },
        { name: 'Empty', values: [null, null, null] },
      ],
    }
    const node = render({ data })
    expect(lines(node)).toHaveLength(3)
    expect(lines(node)[0]?.match(/L/g)).toHaveLength(2)
    expect(sideTexts(node)).toEqual([
      ['1', '2'],
      ['Gap 4', 'Late 6', 'Whole 3'],
    ])
    expect(at({ data }).count).toBe(3)
    expect(
      at({ data })
        .hitIndex(1)
        ?.items.map((i) => i.text),
    ).toEqual(['2', '–', '4'])
  })

  test('right to left, the first moment is on the right', () => {
    const [start = [], end = []] = labels(render({ rtl: true }))
    for (const label of start) expect([label.anchor, label.x > 200]).toEqual(['start', true])
    for (const label of end) expect([label.anchor, label.x < 200]).toEqual(['end', true])
  })

  test('has no legend unless asked, and still names its lines', () => {
    expect(resolveLegend(base).show).toBe(false)
    expect(resolveLegend({ ...base, legend: true }).show).toBe(true)
    expect(chartLabel(base as never)).toBe('slope chart: Chrome, Firefox, Edge')
    const hidden = { series: [{ name: 'A', values: [1, 2], hidden: true }] }
    expect(lines(render({ data: hidden }))).toHaveLength(0)
  })

  test('data table: a row per line, a column per moment', () => {
    expect(tableOf({ ...base, change: { name: 'Difference' } })).toMatchObject({
      columns: ['', '2019', '2024', 'Difference'],
      rows: [
        ['Chrome', '58', '65', '+7'],
        ['Firefox', '9', '3', '−6'],
        ['Edge', '4', '4', '0'],
      ],
    })
    expect(tableOf(base)?.columns).toEqual(['', '2019', '2024'])
  })

  test('min and max set the scale; a value past them is cut at the edge', () => {
    const item = at({ y: { max: 60 } }).hitIndex(0)?.items[1]
    expect(item?.outside).toBe(true)
    expect(item?.y).toBe(at({ y: { max: 60 } }).hitIndex(0)?.area.y)
  })
})
