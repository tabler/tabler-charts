// @vitest-environment happy-dom
/** What the reader zoomed to, marked, selected or hid stays when the page renders its options again. */
import { afterEach, describe, expect, test } from 'vitest'
import type { ChartConfig } from './chart.ts'
import { Chart } from './chart-default.ts'
import { bar } from './charts/bar.ts'
import { candlestick } from './charts/candlestick.ts'
import { line } from './charts/line.ts'
import { map } from './charts/map.ts'
import { pie } from './charts/pie.ts'
import { scatter } from './charts/scatter.ts'
import './index.ts'
import './zoom.ts'
import { flush } from './scheduler.ts'

const charts: Chart<object>[] = []
afterEach(() => {
  for (const chart of charts.splice(0)) chart.destroy()
  document.body.innerHTML = ''
})

/** `count` days from day `from`. */
const days = (from: number, count: number) => {
  const labels = Array.from({ length: count }, (_, i) => `d${from + i}`)
  return { labels, series: [{ name: 'A', values: labels.map((_, i) => i) }] }
}
const base = { type: line, data: days(0, 20), width: 400, height: 200, animate: false }
const make = (config: object) => {
  const el = document.createElement('div')
  document.body.append(el)
  const chart = new Chart(el, config as ChartConfig<object>)
  charts.push(chart)
  flush()
  return chart
}
const settle = () => {
  for (let i = 0; i < 4; i++) flush()
}
const set = (chart: Chart<object>, config: object) => {
  chart.setConfig(config as ChartConfig<object>)
  settle()
}
const update = (chart: Chart<object>, options: object) => {
  chart.update(options as never)
  settle()
}
const key = (chart: Chart<object>, name: string, more: object = {}) => {
  chart.element
    .querySelector('svg.tc-chart')
    ?.dispatchEvent(
      new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }),
    )
  settle()
}
const option = (chart: Chart<object>, name: string) =>
  (chart.config as unknown as Record<string, unknown>)[name]
/** The first and the last category drawn. */
const shown = (chart: Chart<object>) => {
  const { interaction } = chart
  const at = (i: number) => interaction?.hitIndex(i)?.label
  return `${at(0)}..${at((interaction?.count ?? 0) - 1)}`
}

describe('setConfig() keeps the zoom of the reader', () => {
  test('when the page gives the same options again', () => {
    const chart = make({ ...base, zoom: true })
    key(chart, '+')
    expect(shown(chart)).toBe('d5..d14')
    set(chart, { ...base, zoom: { min: 3 } })
    expect(shown(chart)).toBe('d5..d14')
    // Another type with the same categories too.
    set(chart, { ...base, zoom: true, type: bar })
    expect(shown(chart)).toBe('d5..d14')
  })

  test('until the page gives another view than the last time', () => {
    const chart = make({ ...base, zoom: true, view: { start: 2, end: 12 } })
    key(chart, '+')
    const zoomed = shown(chart)
    expect(zoomed).not.toBe('d2..d12')
    set(chart, { ...base, zoom: true, view: { start: 2, end: 12 } })
    expect(shown(chart)).toBe(zoomed)
    set(chart, { ...base, zoom: true, view: { start: 1, end: 3 } })
    expect(shown(chart)).toBe('d1..d3')
    set(chart, { ...base, zoom: true })
    expect(shown(chart)).toBe('d0..d19')
  })

  test('update() always wins, also with the same view or none', () => {
    const view = { start: 2, end: 12 }
    const chart = make({ ...base, zoom: true, view })
    key(chart, '+')
    update(chart, { view })
    expect(shown(chart)).toBe('d2..d12')
    key(chart, '+')
    update(chart, { view: undefined })
    expect(shown(chart)).toBe('d0..d19')
  })

  test('but not for a chart that can no longer be zoomed, or of another kind', () => {
    const chart = make({ ...base, zoom: true })
    key(chart, '+')
    set(chart, base)
    expect(option(chart, 'view')).toBeUndefined()
    set(chart, { ...base, zoom: true })
    key(chart, '+')
    set(chart, { ...base, type: map, zoom: true, data: {} })
    expect(option(chart, 'view')).toBeUndefined()
  })

  test('the config the page passed is not written to', () => {
    const config = { ...base, zoom: true }
    const chart = make(config)
    key(chart, '+')
    set(chart, config)
    expect(shown(chart)).toBe('d5..d14')
    expect(config).not.toHaveProperty('view')
  })
})

test('a brush and its chart keep the range, whichever the page renders again', () => {
  const chart = make({ ...base, sync: 'r' })
  const brush = make({ ...base, sync: 'r', brush: true, selection: { start: 5, end: 9 } })
  settle()
  key(brush, 'ArrowRight', { shiftKey: true })
  expect(shown(chart)).toBe('d6..d10')
  set(chart, { ...base, sync: 'r' })
  set(brush, { ...base, sync: 'r', brush: true, selection: { start: 5, end: 9 } })
  expect(option(brush, 'selection')).toEqual({ start: 6, end: 10 })
  expect(shown(chart)).toBe('d6..d10')
  // With other data in both, they stay on the same labels.
  for (const data of [days(2, 20), days(3, 20)]) {
    chart.setData(data as never)
    brush.setData(data as never)
    settle()
    expect(shown(chart)).toBe('d6..d10')
    expect(option(brush, 'selection')).toEqual(option(chart, 'view'))
  }
})

describe('on a map', () => {
  const shapes = {
    width: 30,
    height: 10,
    regions: {
      A: { name: 'Aland', path: 'M0 0h10v10h-10z' },
      B: { name: 'Bland', path: 'M10 0h10v10h-10z' },
      C: { name: 'Cland', path: 'M20 0h10v10h-10z' },
    },
  }
  const config = { type: map, map: shapes, data: { A: 1, B: 2 }, width: 300, animate: false }

  test('the view and the selection stay, but not the view of another map', () => {
    const chart = make({ ...config, zoom: true, select: 'multiple' })
    const view = { x: 5, y: 0, scale: 2 }
    update(chart, { view, selected: ['A'] })
    set(chart, { ...config, zoom: true, select: 'multiple' })
    expect(option(chart, 'view')).toEqual(view)
    expect(option(chart, 'selected')).toEqual(['A'])
    set(chart, { ...config, map: { ...shapes }, zoom: true, select: 'multiple' })
    expect(option(chart, 'view')).toBeUndefined()
  })

  test('a page that renders again in onSelect keeps every region', () => {
    const heard: string[] = []
    const options = (): object => ({
      ...config,
      select: 'multiple',
      onSelect: (codes: string[]) => {
        heard.push(codes.join())
        chart.setConfig(options() as ChartConfig<object>)
      },
    })
    const chart = make(options())
    key(chart, 'Home')
    key(chart, 'Enter')
    key(chart, 'ArrowRight')
    key(chart, 'Enter')
    expect(heard).toHaveLength(2)
    expect(heard[1]?.split(',')).toHaveLength(2)
    expect(chart.element.querySelectorAll('.tc-region-selected')).toHaveLength(2)
  })
})

describe('with new data, the range of the reader', () => {
  const zoomed = (more: object = {}) => {
    const chart = make({ ...base, zoom: true, ...more })
    key(chart, '+')
    expect(shown(chart)).toBe('d5..d14')
    return chart
  }
  const data = (chart: Chart<object>, next: object) => {
    chart.setData(next as never)
    settle()
    return shown(chart)
  }

  test('stays on its labels', () => {
    const chart = zoomed()
    expect(data(chart, days(1, 20))).toBe('d5..d14')
    expect(data(chart, days(0, 40))).toBe('d5..d14')
    // Labels that left the data leave the range.
    expect(data(chart, days(8, 20))).toBe('d8..d14')
  })

  test('is drawn once, with the new data', () => {
    const chart = zoomed()
    const views: string[] = []
    chart.on('render', () => views.push(shown(chart)))
    data(chart, days(1, 20))
    expect(views).toEqual(['d5..d14'])
  })

  test('follows the end of the data when it reached it', () => {
    const chart = zoomed()
    for (let i = 0; i < 5; i++) key(chart, 'ArrowRight', { shiftKey: true })
    const size = chart.interaction?.count
    expect(shown(chart)).toMatch(/d19$/)
    expect(data(chart, days(0, 22))).toMatch(/d21$/)
    expect(data(chart, days(3, 22))).toMatch(/d24$/)
    expect(chart.interaction?.count).toBe(size)
  })

  test('gives way to everything when too few of its labels are left', () => {
    expect(data(zoomed(), days(100, 20))).toBe('d100..d119')
    expect(data(zoomed(), days(0, 6))).toBe('d0..d5')
  })

  test('is followed through setConfig() too, and in candles', () => {
    const candles = (from: number) =>
      days(from, 20).labels.map((x) => ({ x, open: 1, high: 4, low: 0, close: 3 }))
    const chart = zoomed({ type: candlestick, data: candles(0) })
    set(chart, { ...base, zoom: true, type: candlestick, data: candles(2) })
    expect(shown(chart)).toBe('d5..d14')
  })

  test('a view of the page stays on its indexes', () => {
    const chart = make({ ...base, zoom: true, view: { start: 2, end: 4 } })
    expect(data(chart, days(1, 20))).toBe('d3..d5')
  })
})

describe('a series the reader hid', () => {
  const data = (a?: boolean, names = ['A', 'B']) => ({
    labels: ['x', 'y'],
    series: names.map((name) => ({
      name,
      values: [1, 2],
      ...(name === 'A' && a !== undefined ? { hidden: a } : {}),
    })),
  })
  const options = (a?: boolean, names?: string[]) => ({ ...base, data: data(a, names) })
  /** The legend entries that are hidden, as its buttons show them. */
  const hidden = (chart: Chart<object>) =>
    ['A', 'B', 'C'].filter((name) => chart.isHidden(name)).join()
  const toggle = (chart: Chart<object>, name: string) => {
    chart.toggleSeries(name)
    settle()
  }
  /** Each way a page gives its data again. */
  const ways: [string, (chart: Chart<object>, a?: boolean) => void][] = [
    ['setConfig()', (chart, a) => set(chart, options(a))],
    ['update()', (chart, a) => update(chart, { data: data(a) })],
    [
      'setData()',
      (chart, a) => {
        chart.setData(data(a) as never)
        settle()
      },
    ],
  ]

  describe.each(ways)('through %s', (_, give) => {
    test('stays hidden while the page gives the same `hidden`', () => {
      const chart = make(options())
      toggle(chart, 'A')
      give(chart)
      expect(hidden(chart)).toBe('A')
      // No `hidden` is the same as `false`.
      give(chart, false)
      expect(hidden(chart)).toBe('A')
    })

    test('follows the page once it gives another one', () => {
      const chart = make(options())
      toggle(chart, 'A')
      give(chart, true)
      expect(hidden(chart)).toBe('A')
      give(chart, false)
      expect(hidden(chart)).toBe('')
    })

    test('one the reader showed follows the page too', () => {
      const chart = make(options(true))
      toggle(chart, 'A')
      give(chart, true)
      expect(hidden(chart)).toBe('')
      give(chart, false)
      give(chart, true)
      expect(hidden(chart)).toBe('A')
    })

    test('a new value for one series leaves the others alone', () => {
      const chart = make(options())
      toggle(chart, 'A')
      toggle(chart, 'B')
      give(chart, true)
      give(chart, false)
      expect(hidden(chart)).toBe('B')
    })
  })

  test('is drawn as the page says', () => {
    const chart = make(options())
    const lines = () => chart.element.querySelectorAll('svg.tc-chart .tc-line').length
    const all = lines()
    toggle(chart, 'A')
    expect(lines()).toBeLessThan(all)
    set(chart, options(true))
    set(chart, options(false))
    expect(lines()).toBe(all)
  })

  test('is hidden again when it comes back', () => {
    const chart = make(options())
    toggle(chart, 'A')
    set(chart, options(undefined, ['C', 'B']))
    expect(hidden(chart)).toBe('')
    set(chart, options())
    expect(hidden(chart)).toBe('A')
  })

  test('stays hidden in another chart of the same data, not in another kind', () => {
    const chart = make(options())
    toggle(chart, 'A')
    set(chart, { ...options(), type: bar })
    expect(hidden(chart)).toBe('A')
    const slices = ['A', 'B'].map((name) => ({ name, value: 1 }))
    set(chart, { ...base, type: pie, data: slices })
    expect(hidden(chart)).toBe('')
    set(chart, options())
    expect(hidden(chart)).toBe('')
  })

  test('stays hidden in a chart type without a model of its own', () => {
    const points = {
      ...base,
      type: scatter,
      data: { series: ['A', 'B'].map((name, i) => ({ name, points: [{ x: i, y: i }] })) },
    }
    const chart = make(points)
    toggle(chart, 'A')
    set(chart, { ...points, type: { ...scatter } })
    expect(hidden(chart)).toBe('A')
  })

  test('a page that keeps `hidden` itself, from the event, agrees with the reader', () => {
    const chart = make(options())
    const seen: boolean[] = []
    chart.on('legend-toggle', (event) => {
      seen.push(event.hidden)
      chart.setConfig(options(event.hidden) as unknown as ChartConfig<object>)
    })
    for (const expected of ['A', '', 'A']) {
      toggle(chart, 'A')
      expect(hidden(chart)).toBe(expected)
    }
    expect(seen).toEqual([true, false, true])
  })
})
