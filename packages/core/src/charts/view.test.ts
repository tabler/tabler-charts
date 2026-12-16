// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { ChartConfig } from '../chart.ts'
import { Chart } from '../chart-default.ts'
import '../index.ts'
import '../zoom.ts'
import { flush } from '../scheduler.ts'
import { bar } from './bar.ts'
import { candlestick } from './candlestick.ts'
import { type LineOptions, line } from './line.ts'
import { viewRange, viewWindow } from './view.ts'

const data = {
  labels: ['a', 'b', 'c', 'd', 'e', 'f'],
  series: [{ name: 'A', values: [1, 2, 3, 400, 5, 6] }],
}
const base: ChartConfig<LineOptions> = {
  type: line,
  data,
  width: 400,
  height: 200,
  animate: false,
  locale: 'en-US',
}

let el: HTMLElement
let chart: Chart<object> | undefined

beforeEach(() => {
  el = document.createElement('div')
  document.body.appendChild(el)
})

afterEach(() => {
  chart?.destroy()
  chart = undefined
  el.remove()
})

const texts = (selector: string) =>
  [...el.querySelectorAll(selector)].map((node) => node.textContent)
const xLabels = () => texts('.tc-axis-bottom text')
const yLabels = () => texts('.tc-axis-left text')

describe('viewRange', () => {
  test('is the whole data without a view', () => {
    expect(viewRange(undefined, 6)).toEqual([0, 5])
    expect(viewRange({}, 6)).toEqual([0, 5])
    expect(viewRange(undefined, 0)).toEqual([0, 0])
  })

  test('keeps a view within the data, start before end', () => {
    expect(viewRange({ start: 2, end: 4 }, 6)).toEqual([2, 4])
    expect(viewRange({ start: -3, end: 40 }, 6)).toEqual([0, 5])
    expect(viewRange({ start: 4, end: 1 }, 6)).toEqual([4, 4])
    expect(viewRange({ start: 1.6 }, 6)).toEqual([2, 5])
  })

  test('ignores values that are not numbers', () => {
    const view = { start: 'x', end: Number.NaN } as never
    expect(viewRange(view, 6)).toEqual([0, 5])
  })
})

describe('viewWindow', () => {
  test('returns the options themselves when everything is shown', () => {
    const options = { data, view: { start: 0, end: 5 } }
    expect(viewWindow(options)).toBe(options)
    expect(viewWindow({ data })).toEqual({ data })
  })

  test('cuts labels and values, and names default labels by their place in the data', () => {
    const cut = viewWindow({ data, view: { start: 1, end: 2 } })
    expect(cut.data.labels).toEqual(['b', 'c'])
    expect(cut.data.series[0]?.values).toEqual([2, 3])
    const bare = viewWindow({ data: { series: data.series }, view: { start: 4 } })
    expect((bare.data as typeof data).labels).toEqual([5, 6])
  })

  test('cuts a list of candles', () => {
    const candles = [1, 2, 3, 4].map((x) => ({ x, open: 1, high: 2, low: 0, close: 1 }))
    expect(viewWindow({ data: candles, view: { start: 2 } }).data.map((c) => c.x)).toEqual([3, 4])
  })

  test('gives a custom label format the index in the whole data', () => {
    const seen: number[] = []
    const format = (label: unknown, index: number) => {
      seen.push(index)
      return String(label)
    }
    const cut = viewWindow({ data, view: { start: 3, end: 4 }, x: { format } })
    expect(cut.x.format('d', 0)).toBe('d')
    expect(seen).toEqual([3])
  })

  test('keeps telling what is a forecast when the label of dashFrom is left out', () => {
    const series = [{ name: 'A', values: [1, 2, 3, 4, 5, 6], dashFrom: 'c' }]
    const from = (view: object) =>
      viewWindow({ data: { ...data, series }, view }).data.series[0]?.dashFrom
    expect(from({ start: 3 })).toBe(Number.NEGATIVE_INFINITY)
    expect(from({ end: 1 })).toBe(Number.POSITIVE_INFINITY)
    expect([from({ start: 2 }), from({ end: 2 })]).toEqual(['c', 'c'])
  })
})

describe('view in a chart', () => {
  test('a line chart draws only the range, and the value axis follows it', () => {
    chart = new Chart(el, { ...base, view: { start: 0, end: 2 } })
    expect(xLabels()).toEqual(['a', 'b', 'c'])
    // Without the 400 of "d", the axis ends near 3.
    expect(Math.max(...yLabels().map(Number))).toBeLessThan(10)
    chart.update({ view: undefined } as never)
    flush()
    expect(xLabels()).toEqual(data.labels)
    expect(Math.max(...yLabels().map(Number))).toBe(400)
  })

  test('the tooltip and the table read the range', () => {
    chart = new Chart(el, { ...base, view: { start: 3, end: 4 } })
    expect(chart.interaction?.count).toBe(2)
    expect(chart.interaction?.hitIndex(0)?.label).toBe('d')
    expect(chart.interaction?.hitIndex(0)?.items[0]?.value).toBe(400)
  })

  test('bars and candles take a view too', () => {
    chart = new Chart(el, { ...base, type: bar, view: { start: 4 } } as never)
    expect(el.querySelectorAll('.tc-bar')).toHaveLength(2)
    chart.destroy()
    const candles = ['a', 'b', 'c', 'd'].map((x) => ({ x, open: 1, high: 3, low: 0, close: 2 }))
    chart = new Chart(el, {
      type: candlestick,
      data: candles,
      view: { start: 1, end: 2 },
      width: 400,
      height: 200,
      animate: false,
    })
    expect(xLabels()).toEqual(['b', 'c'])
  })
})
