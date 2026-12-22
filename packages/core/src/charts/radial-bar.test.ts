import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, resolveLegend } from '../chart.ts'
import { chartInteraction, findByClass, findByTag, tableOf } from '../test-utils.ts'
import { type RadialBarOptions, radialBar } from './radial-bar.ts'

const size = { width: 300, height: 300 }
const data = [
  { name: 'Email', value: 76 },
  { name: 'Social', value: 54 },
  { name: 'Ads', value: 31 },
]
const base: ChartConfig<RadialBarOptions> = { type: radialBar, data, id: 'r', locale: 'en-US' }

const render = (config: Partial<ChartConfig<RadialBarOptions>> = {}) =>
  buildChart({ ...base, ...config }, size, 'r')

const textsOf = (node: ReturnType<typeof render>, name: string) =>
  findByClass(node, name).map((t) => t.children.join(''))

/** Angles a path's arc keeps, in degrees. */
const angles = (node: { arc?: readonly number[] } | undefined) =>
  [node?.arc?.[2] ?? Number.NaN, node?.arc?.[3] ?? Number.NaN].map((a) =>
    Math.round((a * 180) / Math.PI),
  )

describe('radial bar', () => {
  test('draws a track and a bar for every item', () => {
    const node = render()
    expect(node.attrs.class).toBe('tc-chart tc-chart-radial-bar')
    expect(findByClass(node, 'tc-radial-bar-track')).toHaveLength(3)
    expect(findByClass(node, 'tc-radial-bar-arc')).toHaveLength(3)
  })

  test('all bars share one scale, rounded up from the largest value', () => {
    const node = render()
    // 76 of 80 over 270°, 54 of 80, 31 of 80.
    expect(findByClass(node, 'tc-radial-bar-arc').map(angles)).toEqual([
      [0, 257],
      [0, 182],
      [0, 105],
    ])
    expect(findByClass(node, 'tc-radial-bar-track').map(angles)).toEqual([
      [0, 270],
      [0, 270],
      [0, 270],
    ])
    expect(textsOf(node, 'tc-tick-label')).toEqual(['0', '20', '40', '60', '80'])
  })

  test('max sets the end of the scale; values outside it are clamped', () => {
    const node = render({
      max: 50,
      data: [
        { name: 'over', value: 80 },
        { name: 'under', value: -5 },
      ],
    })
    expect(findByClass(node, 'tc-radial-bar-arc').map(angles)).toEqual([
      [0, 270],
      [0, 0],
    ])
    expect(textsOf(node, 'tc-tick-label').at(-1)).toBe('50')
  })

  test('bars nest from the outside in', () => {
    const outer = findByClass(render({ thickness: 10, gap: 5 }), 'tc-radial-bar-arc').map(
      (arc) => arc.arc?.[1] ?? 0,
    )
    expect(outer.slice(1).map((r, i) => Math.round((outer[i] ?? 0) - r))).toEqual([15, 15])
  })

  test('names stand left of where the bars start, and replace the legend', () => {
    const node = render()
    const labels = findByClass(node, 'tc-radial-bar-label')
    expect(labels.map((t) => t.children.join(''))).toEqual(['Email', 'Social', 'Ads'])
    expect(labels.every((t) => t.attrs['text-anchor'] === 'end')).toBe(true)
    expect(resolveLegend(base).items).toEqual([])
  })

  test('without names the legend lists the bars', () => {
    for (const options of [{ labels: false }, { startAngle: 90 }, { angle: 360 }]) {
      const config = { ...base, ...options }
      expect(findByClass(buildChart(config, size, 'r'), 'tc-radial-bar-label')).toHaveLength(0)
      expect(resolveLegend(config).items.map((item) => item.name)).toEqual([
        'Email',
        'Social',
        'Ads',
      ])
    }
  })

  test('bars that start at the bottom have their names on the right', () => {
    const labels = findByClass(render({ startAngle: 180 }), 'tc-radial-bar-label')
    expect(labels.every((t) => t.attrs['text-anchor'] === 'start')).toBe(true)
  })

  test('a full circle writes the end of the scale once', () => {
    expect(textsOf(render({ angle: 360 }), 'tc-tick-label')).toEqual(['0', '20', '40', '60'])
  })

  test('ticks: false leaves only the bars and their names', () => {
    const node = render({ ticks: false })
    expect(findByClass(node, 'tc-radial-bar-axis')).toHaveLength(0)
    expect(findByTag(node, 'text')).toHaveLength(3)
  })

  test('a hidden bar is left out, with the legend and without it', () => {
    const hidden = [{ name: 'Email', value: 76, hidden: true }, ...data.slice(1)]
    expect(findByClass(render({ data: hidden }), 'tc-radial-bar-arc')).toHaveLength(2)
    expect(findByClass(render({ data: hidden, labels: false }), 'tc-radial-bar-arc')).toHaveLength(
      2,
    )
  })

  test('empty data and zeros draw nothing broken', () => {
    expect(findByClass(render({ data: [] }), 'tc-radial-bar-arc')).toHaveLength(0)
    const zeros = render({ data: [{ name: 'A', value: 0 }] })
    expect(findByClass(zeros, 'tc-radial-bar-arc').map(angles)).toEqual([[0, 0]])
    expect(textsOf(zeros, 'tc-tick-label').at(-1)).toBe('1.0')
  })

  test('the tooltip reads the value of the bar under the pointer', () => {
    const interaction = chartInteraction(base, size, 'r')
    expect(interaction.count).toBe(3)
    const hit = interaction.hitIndex(1)
    expect(hit?.label).toBe('Social')
    expect(hit?.items[0]?.text).toBe('54')
    // The middle of the chart is inside every bar: no hit.
    expect(interaction.hitTest(150, 150)).toBeNull()
    // On the second bar, and in the open part of the circle at the same radius.
    const second = findByClass(render(), 'tc-radial-bar-arc')[1]
    const r = ((second?.arc?.[0] ?? 0) + (second?.arc?.[1] ?? 0)) / 2
    expect(interaction.hitTest(150 + r, 150)?.label).toBe('Social')
    expect(interaction.hitTest(150 - r * Math.SQRT1_2, 150 - r * Math.SQRT1_2)).toBeNull()
  })

  test('the table lists every bar with its value', () => {
    expect(
      tableOf({ ...base, format: { style: 'percent' }, max: 1, data: data.slice(0, 1) }, 100),
    ).toEqual({ columns: ['', 'Value'], rows: [['Email', '7,600%']] })
  })
})
