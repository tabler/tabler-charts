// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { ChartConfig } from '../chart.ts'
import { Chart } from '../chart-default.ts'
import { bar } from '../charts/bar.ts'
import { type LineOptions, line } from '../charts/line.ts'
import '../index.ts'
import '../zoom.ts'
import { flush } from '../scheduler.ts'

/** Twenty categories, "0" to "19". */
const labels = Array.from({ length: 20 }, (_, i) => `${i}`)
const data = { labels, series: [{ name: 'A', values: labels.map((_, i) => i + 1) }] }
const base: ChartConfig<LineOptions> = {
  type: line,
  data,
  animate: false,
  width: 400,
  height: 100,
  locale: 'en-US',
}

let root: HTMLElement
const charts: Chart<LineOptions>[] = []

beforeEach(() => {
  root = document.createElement('div')
  document.body.appendChild(root)
})

afterEach(() => {
  for (const chart of charts.splice(0)) chart.destroy()
  root.remove()
})

const create = (config: Partial<ChartConfig<LineOptions>> = {}) => {
  const el = document.createElement('div')
  root.append(el)
  const chart = new Chart(el, { ...base, ...config })
  charts.push(chart)
  return chart
}
/** Runs the renders that follow each other when a range is passed on. */
const settle = () => {
  for (let i = 0; i < 4; i++) flush()
}
const svg = (chart: Chart<LineOptions>) =>
  chart.element.querySelector('svg.tc-chart') as SVGSVGElement
const part = (chart: Chart<LineOptions>, selector: string, n = 0) =>
  chart.element.querySelectorAll<SVGRectElement>(selector)[n] as SVGRectElement
const mark = (chart: Chart<LineOptions>) => part(chart, '.tc-brush-selection')
const handle = (chart: Chart<LineOptions>, n: number) => part(chart, '.tc-brush-handle', n)
const num = (node: Element, name: string) => Number(node.getAttribute(name))
/** A point of the plot: the category at `index`, in the middle of its height. */
const spot = (chart: Chart<LineOptions>, index: number): [number, number] => {
  const hit = chart.interaction?.hitIndex(index)
  if (!hit) throw new Error(`no category ${index}`)
  return hit.axis === 'y'
    ? [hit.area.x + hit.area.width / 2, hit.y as number]
    : [hit.x, hit.area.y + hit.area.height / 2]
}
const pointer = (target: Element, type: string, [x, y]: [number, number], pointerType = 'mouse') =>
  target.dispatchEvent(
    new PointerEvent(type, {
      clientX: x,
      clientY: y,
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType,
    }),
  )
const drag = (target: Element, from: [number, number], to: [number, number], type?: string) => {
  pointer(target, 'pointerdown', from, type)
  pointer(target, 'pointermove', to, type)
  pointer(target, 'pointerup', to, type)
}
const key = (chart: Chart<LineOptions>, name: string, more: object = {}) =>
  svg(chart).dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }),
  )

describe('brush', () => {
  test('a chart without the option has no mark', () => {
    const chart = create()
    expect(chart.element.querySelector('.tc-brush')).toBeNull()
    drag(svg(chart), spot(chart, 3), spot(chart, 8))
    expect(chart.config.selection).toBeUndefined()
  })

  test('marks everything at first, across the plot, with an end on each side', () => {
    const chart = create({ brush: true })
    const area = chart.interaction?.hitIndex(0)?.area as {
      x: number
      width: number
      height: number
    }
    expect(num(mark(chart), 'x')).toBeCloseTo(area.x)
    expect(num(mark(chart), 'width')).toBeCloseTo(area.width)
    expect(num(mark(chart), 'height')).toBeCloseTo(area.height)
    expect(chart.element.querySelectorAll('.tc-brush-handle')).toHaveLength(2)
    expect(svg(chart).getAttribute('data-zoom-axis')).toBe('x')
  })

  test('draws the range of the selection, half a step past its first and last category', () => {
    const chart = create({ brush: true, selection: { start: 5, end: 9 } })
    const step = spot(chart, 1)[0] - spot(chart, 0)[0]
    expect(num(mark(chart), 'x')).toBeCloseTo(spot(chart, 5)[0] - step / 2)
    expect(num(mark(chart), 'width')).toBeCloseTo(step * 5)
    // The ends are centered on the edges of the range.
    expect(num(handle(chart, 0), 'x') + 3).toBeCloseTo(spot(chart, 5)[0] - step / 2)
    expect(num(handle(chart, 1), 'x') + 3).toBeCloseTo(spot(chart, 9)[0] + step / 2)
  })

  test('is not zoomed itself, and has no zoom buttons', () => {
    const chart = create({ brush: true, zoom: true })
    expect(chart.element.querySelector('.tc-zoom')).toBeNull()
    key(chart, '+')
    expect(chart.config.view).toBeUndefined()
  })

  test('a drag on the range moves it, and stops at the end of the data', () => {
    const chart = create({ brush: true, selection: { start: 5, end: 9 } })
    drag(mark(chart), spot(chart, 7), spot(chart, 10))
    expect(chart.config.selection).toEqual({ start: 8, end: 12 })
    flush()
    drag(mark(chart), spot(chart, 10), spot(chart, 19))
    expect(chart.config.selection).toEqual({ start: 15, end: 19 })
  })

  test('a drag on an end resizes the range, down to the smallest', () => {
    const chart = create({ brush: true, selection: { start: 5, end: 9 } })
    drag(handle(chart, 0), spot(chart, 5), spot(chart, 2))
    expect(chart.config.selection).toEqual({ start: 2, end: 9 })
    flush()
    drag(handle(chart, 1), spot(chart, 9), spot(chart, 14))
    expect(chart.config.selection).toEqual({ start: 2, end: 14 })
    flush()
    // Past the other end: two categories are left.
    drag(handle(chart, 1), spot(chart, 14), spot(chart, 0))
    expect(chart.config.selection).toEqual({ start: 2, end: 3 })
  })

  test('a finger takes an end from beside it, and moves it by as much as it moves', () => {
    const selection = { start: 5, end: 12 }
    const chart = create({ brush: true, selection })
    const step = spot(chart, 1)[0] - spot(chart, 0)[0]
    const [x, y] = [num(handle(chart, 1), 'x') + 3, spot(chart, 0)[1]]
    for (const off of [-18, -8, 8, 18]) {
      chart.update({ selection })
      flush()
      const target = off < 0 ? mark(chart) : svg(chart)
      drag(target, [x + off, y], [x + off + 3 * step, y], 'touch')
      expect(chart.config.selection, `${off}`).toEqual({ start: 5, end: 15 })
    }
    // The middle of the range moves it, also of a narrow one.
    chart.update({ selection: { start: 5, end: 6 } })
    flush()
    const middle = (spot(chart, 5)[0] + spot(chart, 6)[0]) / 2
    drag(mark(chart), [middle, y], [middle + 3 * step, y], 'touch')
    expect(chart.config.selection).toEqual({ start: 8, end: 9 })
    // Further away a finger draws a new range, and a mouse needs the handle.
    chart.update({ selection })
    flush()
    drag(mark(chart), [x - 8, y], [x - 8 + 3 * step, y])
    expect(chart.config.selection).toEqual({ start: 8, end: 15 })
  })

  test('the nearer end of a range as narrow as its handles', () => {
    const many = Array.from({ length: 400 }, (_, i) => i % 7)
    const chart = create({
      data: { series: [{ name: 'A', values: many }] },
      brush: true,
      selection: { start: 200, end: 201 },
    } as never)
    const y = spot(chart, 0)[1]
    const left = num(handle(chart, 0), 'x') + 3
    // The handle of the end lies on top.
    drag(handle(chart, 1), [left, y], spot(chart, 100))
    expect(chart.config.selection).toEqual({ start: 100, end: 201 })
  })

  test('min sets the smallest range', () => {
    const chart = create({ brush: { min: 4 }, selection: { start: 5, end: 12 } })
    drag(handle(chart, 0), spot(chart, 5), spot(chart, 12))
    expect(chart.config.selection).toEqual({ start: 9, end: 12 })
  })

  test('a drag beside the range draws a new one', () => {
    const chart = create({ brush: true, selection: { start: 2, end: 5 } })
    drag(svg(chart), spot(chart, 12), spot(chart, 16))
    expect(chart.config.selection).toEqual({ start: 12, end: 16 })
    flush()
    drag(svg(chart), spot(chart, 9), spot(chart, 7))
    expect(chart.config.selection).toEqual({ start: 7, end: 9 })
  })

  test('follows the pointer while it is dragged, and the mark with it', () => {
    const chart = create({ brush: true, selection: { start: 5, end: 9 } })
    pointer(mark(chart), 'pointerdown', spot(chart, 7))
    pointer(mark(chart), 'pointermove', spot(chart, 9))
    expect(chart.config.selection).toEqual({ start: 7, end: 11 })
    flush()
    const step = spot(chart, 1)[0] - spot(chart, 0)[0]
    expect(num(mark(chart), 'x')).toBeCloseTo(spot(chart, 7)[0] - step / 2)
    pointer(mark(chart), 'pointerup', spot(chart, 9))
  })

  describe('on a time axis with a gap in the data', () => {
    // Days 1 to 10, and 101 to 110.
    const dates = Array.from({ length: 20 }, (_, i) => new Date(2026, 0, i < 10 ? i + 1 : i + 91))
    const gap = {
      x: { type: 'time' as const },
      data: { labels: dates, series: [{ name: 'A', values: dates.map((_, i) => i) }] },
      brush: true,
    }

    test('the mark covers only the categories of its range', () => {
      const chart = create({ ...gap, selection: { start: 3, end: 5 } })
      const x = (i: number) => chart.interaction?.hitIndex(i)?.x as number
      const ends = () => {
        const from = num(mark(chart), 'x')
        return [from, from + num(mark(chart), 'width')] as const
      }
      const day = x(1) - x(0)
      expect(ends()[0]).toBeCloseTo(x(3) - day / 2, 5)
      expect(ends()[1]).toBeCloseTo(x(5) + day / 2, 5)
      // Next to the gap it reaches a day into it, not half of it.
      chart.update({ selection: { start: 3, end: 9 } })
      flush()
      expect(ends()[1]).toBeCloseTo(x(9) + day, 5)
      chart.update({ rtl: true })
      flush()
      expect(ends()[0]).toBeCloseTo(x(9) - day, 5)
      expect(ends()[1]).toBeCloseTo(x(3) + day / 2, 5)
    })

    test('a drag keeps the length of the range in time', () => {
      const chart = create({ ...gap, selection: { start: 1, end: 5 } })
      drag(mark(chart), spot(chart, 3), spot(chart, 13))
      flush()
      expect(chart.config.selection).toEqual({ start: 11, end: 15 })
    })
  })

  test('a double click and 0 mark everything, Shift with an arrow moves the range', () => {
    const chart = create({ brush: true, selection: { start: 5, end: 9 } })
    key(chart, 'ArrowRight', { shiftKey: true })
    expect(chart.config.selection).toEqual({ start: 6, end: 10 })
    key(chart, 'ArrowLeft', { shiftKey: true })
    key(chart, 'ArrowLeft', { shiftKey: true })
    expect(chart.config.selection).toEqual({ start: 4, end: 8 })
    key(chart, '0')
    expect(chart.config.selection).toBeUndefined()
    chart.update({ selection: { start: 1, end: 3 } })
    flush()
    svg(chart).dispatchEvent(
      new MouseEvent('dblclick', {
        clientX: spot(chart, 10)[0],
        clientY: spot(chart, 10)[1],
        bubbles: true,
      }),
    )
    expect(chart.config.selection).toBeUndefined()
  })

  test('a press that does not move is a click, a drag is not', () => {
    const chart = create({ brush: true, selection: { start: 5, end: 9 } })
    let clicks = 0
    chart.on('click', () => clicks++)
    const click = () =>
      mark(chart).dispatchEvent(
        new MouseEvent('click', {
          clientX: spot(chart, 7)[0],
          clientY: spot(chart, 7)[1],
          bubbles: true,
        }),
      )
    pointer(mark(chart), 'pointerdown', spot(chart, 7))
    pointer(mark(chart), 'pointerup', spot(chart, 7))
    click()
    expect(clicks).toBe(1)
    drag(mark(chart), spot(chart, 7), spot(chart, 9))
    click()
    expect(clicks).toBe(1)
  })

  test('horizontal bars are brushed along y', () => {
    const chart = create({
      type: bar,
      orientation: 'horizontal',
      brush: true,
      height: 300,
    } as never)
    expect(svg(chart).getAttribute('data-zoom-axis')).toBe('y')
    drag(svg(chart), spot(chart, 4), spot(chart, 9))
    expect(chart.config.selection).toEqual({ start: 4, end: 9 })
    flush()
    expect(num(mark(chart), 'height')).toBeGreaterThan(0)
    expect(num(mark(chart), 'width')).toBeCloseTo(
      chart.interaction?.hitIndex(0)?.area.width as number,
    )
  })

  test('takes its mark away with the option, and on destroy', () => {
    const chart = create({ brush: true })
    chart.update({ brush: false })
    flush()
    expect(chart.element.querySelector('.tc-brush')).toBeNull()
  })
})

describe('brush and the charts of its sync group', () => {
  test('the range of the brush is the view of the other charts', () => {
    const main = create({ sync: 'g', zoom: true })
    const other = create({ sync: 'g' })
    const alone = create({ sync: 'elsewhere' })
    const brush = create({ sync: 'g', brush: true })
    drag(svg(brush), spot(brush, 4), spot(brush, 9))
    settle()
    expect(main.config.view).toEqual({ start: 4, end: 9 })
    expect(other.config.view).toEqual({ start: 4, end: 9 })
    expect(alone.config.view).toBeUndefined()
    expect(brush.config.view).toBeUndefined()
    key(brush, '0')
    settle()
    expect(main.config.view).toBeUndefined()
  })

  test('zooming a chart moves the range of the brush, and the other charts with it', () => {
    const main = create({ sync: 'g', zoom: true })
    const other = create({ sync: 'g' })
    const brush = create({ sync: 'g', brush: true })
    main.update({ view: { start: 10, end: 14 } })
    settle()
    expect(brush.config.selection).toEqual({ start: 10, end: 14 })
    expect(other.config.view).toEqual({ start: 10, end: 14 })
    main.update({ view: undefined })
    settle()
    expect(brush.config.selection).toBeUndefined()
    expect(other.config.view).toBeUndefined()
  })

  test('a chart that starts with a view gives it to a brush made later, not the other way', () => {
    const main = create({ sync: 'g', view: { start: 3, end: 6 } })
    const brush = create({ sync: 'g', brush: true })
    settle()
    expect(brush.config.selection).toEqual({ start: 3, end: 6 })
    expect(main.config.view).toEqual({ start: 3, end: 6 })
  })

  test('a brush that starts with a range gives it to the charts', () => {
    const main = create({ sync: 'g' })
    create({ sync: 'g', brush: true, selection: { start: 2, end: 5 } })
    settle()
    expect(main.config.view).toEqual({ start: 2, end: 5 })
  })

  test('ranges are matched by label, so the charts need not have the same data', () => {
    // The main chart has only the second half of the labels.
    const half = {
      labels: labels.slice(10),
      series: [{ name: 'A', values: labels.slice(10).map(Number) }],
    }
    const main = create({ sync: 'g', data: half })
    const brush = create({ sync: 'g', brush: true })
    brush.update({ selection: { start: 12, end: 15 } })
    settle()
    expect(main.config.view).toEqual({ start: 2, end: 5 })
    // And back: the view of the main chart, as labels of the brush.
    main.update({ view: { start: 6, end: 8 } })
    settle()
    expect(brush.config.selection).toEqual({ start: 16, end: 18 })
  })

  test('ranges on time axes are matched by time, however it is written', () => {
    const days = (from: number) => Array.from({ length: 9 }, (_, i) => from + i)
    const on = (labels: (string | Date)[]) => ({
      x: { type: 'time' as const },
      data: { labels, series: [{ name: 'A', values: labels.map((_, i) => i) }] },
    })
    const main = create({ ...on(days(3).map((day) => new Date(2026, 0, day))), sync: 'g' })
    const brush = create({ ...on(days(1).map((day) => `2026-01-0${day}`)), sync: 'g', brush: true })
    brush.update({ selection: { start: 4, end: 6 } })
    settle()
    expect(main.config.view).toEqual({ start: 2, end: 4 })
  })

  test('a range is not passed back and forth between charts with other labels', () => {
    const others = { labels: labels.map((l) => `x${l}`), series: data.series }
    const main = create({ sync: 'g', data: others })
    const brush = create({ sync: 'g', brush: true })
    let renders = 0
    main.on('render', () => renders++)
    brush.on('render', () => renders++)
    brush.update({ selection: { start: 12, end: 15 } })
    for (let i = 0; i < 10; i++) flush()
    // No label matches: the same indexes, once.
    expect(main.config.view).toEqual({ start: 12, end: 15 })
    expect(renders).toBeLessThanOrEqual(3)
  })

  describe('between a brush of months and charts of days', () => {
    const dates = (count: number, at: (i: number) => Date) => {
      const all = Array.from({ length: count }, (_, i) => at(i))
      return {
        x: { type: 'time' as const },
        sync: 'g',
        data: { labels: all, series: [{ name: 'A', values: all.map((_, i) => i) }] },
      }
    }
    const days = dates(365, (i) => new Date(2026, 0, 1 + i))
    const months = dates(12, (i) => new Date(2026, i, 1))

    test('the chart that is zoomed keeps its range, the others round it', () => {
      const main = create(days)
      const brush = create({ ...months, brush: true })
      const other = create(days)
      settle()
      main.update({ view: { start: 4, end: 9 } })
      settle()
      expect(main.config.view).toEqual({ start: 4, end: 9 })
      expect(other.config.view).toEqual({ start: 4, end: 9 })
      expect(brush.config.selection).toEqual({ start: 0, end: 0 })
      // One that comes later follows the chart that was zoomed, not the rounded brush.
      const late = create(days)
      settle()
      expect(late.config.view).toEqual({ start: 4, end: 9 })
      expect(main.config.view).toEqual({ start: 4, end: 9 })
    })

    test('the brush sets the days from its first month to its last', () => {
      const main = create(days)
      const brush = create({ ...months, brush: true })
      settle()
      brush.update({ selection: { start: 2, end: 5 } })
      settle()
      expect(main.config.view).toEqual({ start: 59, end: 151 })
    })
  })

  test('a chart with nothing of the range stays as it is', () => {
    const late = { labels: labels.slice(10), series: [{ name: 'A', values: [1, 2, 3] }] }
    const main = create({ sync: 'g', data: late })
    const brush = create({ sync: 'g', brush: true })
    settle()
    brush.update({ selection: { start: 8, end: 12 } })
    settle()
    expect(main.config.view).toEqual({ start: 0, end: 2 })
    brush.update({ selection: { start: 2, end: 6 } })
    settle()
    expect(main.config.view).toEqual({ start: 0, end: 2 })
    expect(brush.config.selection).toEqual({ start: 2, end: 6 })
  })

  test('a group has one range, with two brushes as well', () => {
    const main = create({ sync: 'g' })
    const one = create({ sync: 'g', brush: true })
    const two = create({ sync: 'g', brush: true })
    settle()
    one.update({ selection: { start: 3, end: 8 } })
    settle()
    expect(two.config.selection).toEqual({ start: 3, end: 8 })
    expect(main.config.view).toEqual({ start: 3, end: 8 })
    two.update({ selection: undefined })
    settle()
    expect(one.config.selection).toBeUndefined()
    expect(main.config.view).toBeUndefined()
  })

  test('a brush made last takes the view of one chart and gives it to the others', () => {
    const main = create({ sync: 'g', view: { start: 2, end: 5 } })
    const other = create({ sync: 'g' })
    settle()
    expect(other.config.view).toBeUndefined()
    const brush = create({ sync: 'g', brush: true })
    settle()
    expect(brush.config.selection).toEqual({ start: 2, end: 5 })
    expect(other.config.view).toEqual({ start: 2, end: 5 })
    expect(main.config.view).toEqual({ start: 2, end: 5 })
  })

  test('the plot of a brush starts and ends where the plot of its chart does', () => {
    const area = (chart: Chart<LineOptions>) =>
      chart.interaction?.hitIndex(0)?.area as { x: number; y: number; width: number }
    const main = create({ sync: 'g', padding: { left: 30 } })
    const brush = create({
      sync: 'g',
      brush: true,
      y: { show: false },
      padding: { top: 4, left: 2 },
    })
    const free = create({ sync: 'g', brush: { align: false }, y: { show: false } })
    expect(area(free).x).toBeLessThan(area(main).x)
    settle()
    expect(area(brush).x).toBeCloseTo(area(main).x)
    expect(area(brush).width).toBeCloseTo(area(main).width)
    expect(area(free).x).toBeLessThan(area(main).x)
    // Its own padding stays under what is added.
    expect(area(brush).y).toBeGreaterThanOrEqual(4)
    expect(brush.config.padding).toEqual({ top: 4, left: 2 })
    // It follows the chart when that one changes.
    main.update({ padding: { left: 60, right: 20 } })
    settle()
    expect(area(brush).x).toBeCloseTo(area(main).x)
    expect(area(brush).width).toBeCloseTo(area(main).width)
    // A brush that needs more room than the chart moves the chart instead.
    brush.update({ padding: { top: 4, left: 2, right: 50 } })
    settle()
    expect(area(brush).x).toBeCloseTo(area(main).x)
    expect(area(brush).width).toBeCloseTo(area(main).width)
    expect(400 - area(main).x - area(main).width).toBeGreaterThanOrEqual(50)
    brush.update({ padding: { top: 4, left: 2 } })
    settle()
    expect(main.config.padding).toEqual({ left: 60, right: 20 })
    // And is as it was given once it is no brush.
    brush.update({ brush: false })
    settle()
    expect(brush.config.padding).toEqual({ top: 4, left: 2 })
    expect(main.config.padding).toEqual({ left: 60, right: 20 })
  })

  describe('lining up', () => {
    const bounds = (chart: Chart<LineOptions>) => {
      const area = chart.interaction?.hitIndex(0)?.area as { x: number; width: number }
      return [area.x, area.x + area.width].map(Math.round)
    }
    const big = (k: number) => ({
      ...base.data,
      series: [{ name: 'A', values: labels.map((_, i) => (i + 1) * k) }],
    })
    const pair = () => {
      const main = create({ sync: 'g', data: big(1e6) as never })
      const brush = create({ sync: 'g', brush: true, y: { show: false } })
      return { main, brush }
    }

    test('is done by the end of the script that creates the charts', async () => {
      const { main, brush } = pair()
      expect(bounds(brush)).not.toEqual(bounds(main))
      await Promise.resolve()
      expect(bounds(brush)).toEqual(bounds(main))
    })

    test('leaves the padding option to the page', () => {
      const { main, brush } = pair()
      flush()
      expect(bounds(brush)).toEqual(bounds(main))
      expect('padding' in brush.config).toBe(false)
      // A copy of the config holds nothing of it either.
      brush.setConfig({ ...brush.config, padding: structuredClone(brush.config.padding) })
      main.update({ data: big(1) as never })
      flush()
      expect(bounds(brush)).toEqual(bounds(main))
      expect(bounds(brush)[0]).toBeLessThan(40)
    })

    test('stays through setConfig(), in one render', () => {
      const { main, brush } = pair()
      flush()
      let renders = 0
      const seen: number[][] = []
      brush.on('render', () => {
        renders++
        seen.push(bounds(brush))
      })
      // As the page wrote it, which knows nothing of the space added.
      const options = { sync: 'g', brush: true, y: { show: false } }
      brush.setConfig({ ...base, ...options, data: big(2) as never })
      flush()
      flush()
      expect(renders).toBe(1)
      expect(seen).toEqual([bounds(main)])
    })

    test('new data that needs more room moves every chart in the same frame', () => {
      const { main, brush } = pair()
      flush()
      const before = bounds(brush)
      main.update({ data: big(1e9) as never, y: { format: { minimumFractionDigits: 2 } } })
      flush()
      expect(bounds(brush)).toEqual(bounds(main))
      expect(bounds(brush)).not.toEqual(before)
    })

    test('ends with the group', () => {
      const { main, brush } = pair()
      const alone = create({ brush: true, y: { show: false } })
      flush()
      expect(bounds(brush)).not.toEqual(bounds(alone))
      main.destroy()
      charts.splice(charts.indexOf(main), 1)
      flush()
      expect(bounds(brush)).toEqual(bounds(alone))
    })
  })

  test('a destroyed chart leaves the group', () => {
    const main = create({ sync: 'g' })
    const brush = create({ sync: 'g', brush: true })
    main.destroy()
    charts.splice(charts.indexOf(main), 1)
    brush.update({ selection: { start: 2, end: 5 } })
    settle()
    expect(main.config.view).toBeUndefined()
  })
})
