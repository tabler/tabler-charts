import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig } from '../chart.ts'
import { types } from '../chart-types.ts'
import { chartInteraction, findByTag, tableOf } from '../test-utils.ts'
import type { VNode } from '../vnode.ts'
import { categoryLabels } from './dates.ts'

const size = { width: 600, height: 300 }
const days = [new Date(2026, 0, 1), new Date(2026, 1, 1), new Date(2026, 2, 1)]
const shown = ['Jan 1, 2026', 'Feb 1, 2026', 'Mar 1, 2026']

const config = (name: keyof typeof types, options: object = {}) =>
  ({
    type: types[name],
    id: 'd',
    locale: 'en-US',
    data:
      name === 'candlestick'
        ? days.map((x) => ({ x, open: 1, high: 4, low: 0, close: 3 }))
        : { labels: days, series: [{ name: 'One', values: [1, 2, 3] }] },
    ...options,
  }) as unknown as ChartConfig<object>

const texts = (node: VNode) => findByTag(node, 'text').map((t) => JSON.stringify(t.children))

describe('Date labels', () => {
  const cases: [keyof typeof types, object][] = [
    ['line', {}],
    ['area', {}],
    ['bar', {}],
    ['bar', { orientation: 'horizontal' }],
    ['radar', {}],
    ['heatmap', {}],
    ['candlestick', {}],
  ]
  test.each(cases)('%s %o: dates on the axis, in the tooltip and in the table', (name, options) => {
    const chart = config(name, options)
    const all = texts(buildChart(chart, size, 'd')).join()
    expect(all).not.toContain('GMT')
    expect(all).toContain('2026')
    const interaction = chartInteraction(chart, size, 'd')
    expect([0, 1, 2].map((i) => interaction.hitIndex(i)?.title)).toEqual(shown)
    expect(tableOf(chart)?.rows.map((row) => row[0])).toEqual(shown)
  })

  test('a format of your own still gets the Date', () => {
    const format = (label: unknown) => `D${(label as Date).getMonth() + 1}`
    for (const [name, options] of [
      ['bar', { x: { format } }],
      ['heatmap', { x: { format } }],
      ['radar', { format }],
    ] as const) {
      const interaction = chartInteraction(config(name, options), size, 'd')
      expect(interaction.hitIndex(1)?.title, name).toBe('D2')
    }
  })

  test('the time of day shows on labels close together, and text stays as it is', () => {
    const hours = [new Date(2026, 0, 1, 9), new Date(2026, 0, 1, 15)]
    expect(categoryLabels(hours, false, 'en-US')(hours[1] as Date)).toMatch(/Jan 1, 2026, 3:00\sPM/)
    const mixed = categoryLabels(['2026-01-01', 7, days[0] as Date], false, 'en-US')
    expect([mixed('2026-01-01'), mixed(7), mixed(days[0] as Date)]).toEqual([
      '2026-01-01',
      '7',
      'Jan 1, 2026',
    ])
  })
})
