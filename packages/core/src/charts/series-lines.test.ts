/** A series drawn as a line is the same line in a line chart and over the bars of a bar chart. */
import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig } from '../chart.ts'
import { area, bar, line } from '../index.ts'
import type { Hit } from '../interaction.ts'
import { chartInteraction, findByClass } from '../test-utils.ts'
import type { VNode } from '../vnode.ts'
import type { Series } from './cartesian.ts'

const labels = ['a', 'b', 'c', 'd', 'e']
const values = [6, 3, 7, 2, 8]
const size = { width: 420, height: 240 }
const y = { min: 0, max: 10 }

type More = Partial<Series>
type Kind = (more: More, options?: object) => ChartConfig<object>
const own =
  (type: object): Kind =>
  (more, options) =>
    ({
      type,
      locale: 'en-US',
      y,
      data: { labels, series: [{ name: 'S', values, ...more }] },
      ...options,
    }) as ChartConfig<object>
const over =
  (type: 'line' | 'area', orientation = 'vertical'): Kind =>
  (more, options) =>
    ({
      type: bar,
      locale: 'en-US',
      y,
      orientation,
      data: {
        labels,
        series: [
          { name: 'S', values, type, ...more },
          { name: 'Bars', values: [1, 2, 3, 4, 5] },
        ],
      },
      ...options,
    }) as ChartConfig<object>

const lineKinds: [string, Kind][] = [
  ['line chart', own(line)],
  ['line over bars', over('line')],
  ['line over bars from the side', over('line', 'horizontal')],
]
const areaKinds: [string, Kind][] = [
  ['area chart', own(area)],
  ['area over bars', over('area')],
]

const draw = (config: ChartConfig<object>) => buildChart(config, size, 't')
const marks = (node: VNode, name: string) => findByClass(node, name)
const has = (node: VNode, name: string) => marks(node, name).length
/** The inline style of a node, by property. */
const styleOf = (node: VNode | undefined): Record<string, string> =>
  Object.fromEntries(
    String(node?.attrs.style ?? '')
      .split(';')
      .map((part) => part.split(':')),
  )
/** A node and all inside it, in the order they are drawn. */
const all = (node: VNode): VNode[] => [
  node,
  ...node.children.flatMap((child) => (typeof child === 'string' ? [] : all(child))),
]
const groupOf = (node: VNode) =>
  marks(node, 'tc-series').find((g) => g.key === 'S' && has(g, 'tc-line')) as VNode

/** Whether the clip path of a mark lets the point through. */
function shows(node: VNode, url: unknown, at: { x: number; y: number | null }): boolean {
  const clip = all(node).find((n) => n.attrs.id === String(url).slice(5, -1))
  const r = (clip as VNode & { children: VNode[] }).children[0]?.attrs as unknown as {
    x: number
    y: number
    width: number
    height: number
  }
  const py = at.y as number
  return at.x >= r.x && at.x <= r.x + r.width && py >= r.y && py <= r.y + r.height
}
const itemAt = (config: ChartConfig<object>, index: number) =>
  (chartInteraction(config, size, 't').hitIndex(index) as Hit).items[0] as Hit['items'][0]

describe.each([...lineKinds, ...areaKinds])('%s', (_, kind) => {
  test('dashFrom: solid before the label, dashed after it', () => {
    for (const options of [{}, { rtl: true }]) {
      const config = kind({ dashFrom: 'c' }, options)
      const node = draw(config)
      const [solid, dashed] = marks(groupOf(node), 'tc-line')
      expect(solid?.attrs.d).toBe(dashed?.attrs.d)
      expect(styleOf(dashed)['--tc-series-dash']).toBe('5 4')
      for (const [index, before] of [
        [0, true],
        [1, true],
        [3, false],
        [4, false],
      ] as const) {
        const at = itemAt(config, index)
        expect(shows(node, solid?.attrs['clip-path'], at)).toBe(before)
        expect(shows(node, dashed?.attrs['clip-path'], at)).toBe(!before)
      }
    }
  })

  test('dashFrom: a dash of its own is for the forecast only', () => {
    const group = groupOf(draw(kind({ dashFrom: 'c', dash: 3 })))
    expect(styleOf(group)['--tc-series-dash']).toBeUndefined()
    expect(styleOf(marks(group, 'tc-line-dashed')[0])['--tc-series-dash']).toBe('3px')
    // All of it is a forecast, or nothing is.
    const whole = groupOf(draw(kind({ dashFrom: 'a' })))
    expect(has(whole, 'tc-line')).toBe(1)
    expect(styleOf(whole)['--tc-series-dash']).toBe('5 4')
    const none = groupOf(draw(kind({ dashFrom: 'e', dash: 3 })))
    expect(has(none, 'tc-line')).toBe(1)
    expect(styleOf(none)['--tc-series-dash']).toBeUndefined()
  })

  test.each([
    ['plain', {}],
    ['reversed', { y: { min: 10, max: 0 } }],
    ['right to left', { rtl: true }],
    ['log', { y: { scale: 'log', min: 1, max: 100 } }],
    ['reversed log', { y: { scale: 'log', min: 100, max: 1 } }],
  ])('threshold: the part below it takes its color, %s', (_name, options) => {
    const config = kind({ threshold: { value: 5, color: '#d63939' } }, options)
    const node = draw(config)
    const below = marks(groupOf(node), 'tc-threshold-below')[0]
    expect(styleOf(below)['--tc-series-color']).toBe('#d63939')
    values.forEach((value, index) => {
      const item = itemAt(config, index)
      expect(shows(node, below?.attrs['clip-path'], item)).toBe(value < 5)
      expect(item.color).toBe(value < 5 ? '#d63939' : undefined)
    })
  })
})

test.each(areaKinds)('%s: the area past dashFrom is hatched', (_, kind) => {
  const node = draw(kind({ dashFrom: 'c' }))
  expect(has(node, 'tc-area-forecast')).toBe(1)
  expect(has(node, 'tc-forecast-hatch')).toBe(1)
  const plain = draw(kind({}))
  expect(has(plain, 'tc-area')).toBe(1)
  expect(has(plain, 'tc-forecast-hatch')).toBe(0)
})

test('an area over bars covers no line, wherever it stands in the list', () => {
  const node = draw({
    type: bar,
    data: {
      labels,
      series: [
        { name: 'Line', values, type: 'line' },
        { name: 'Bars', values },
        { name: 'Area', values, type: 'area' },
      ],
    },
  } as ChartConfig<object>)
  const names = all(node).map(
    (n) => String(n.attrs.class ?? '').match(/^tc-(bar|area|line)(?![-\w])/)?.[1],
  )
  const order = names.filter((name, i, list) => name && !list.slice(0, i).includes(name))
  // Nor does a line come before the last area.
  expect(names.indexOf('line')).toBeGreaterThan(names.lastIndexOf('area'))
  expect(order).toEqual(['bar', 'area', 'line'])
})

test('a bar takes no color from a threshold', () => {
  const config = {
    type: bar,
    data: { labels, series: [{ name: 'S', values, threshold: 5 }] },
  } as ChartConfig<object>
  expect(itemAt(config, 1)).not.toHaveProperty('color')
})
