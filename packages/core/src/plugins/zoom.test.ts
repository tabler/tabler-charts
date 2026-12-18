// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { ChartConfig } from '../chart.ts'
import { Chart } from '../chart-default.ts'
import { type BarOptions, bar } from '../charts/bar.ts'
import { type LineOptions, line } from '../charts/line.ts'
import { pie } from '../charts/pie.ts'
import '../index.ts'
import '../zoom.ts'
import { flush } from '../scheduler.ts'

/** Twenty categories, "0" to "19". */
const data = {
  labels: Array.from({ length: 20 }, (_, i) => `${i}`),
  series: [{ name: 'A', values: Array.from({ length: 20 }, (_, i) => i + 1) }],
}
const base: ChartConfig<LineOptions> = {
  type: line,
  data,
  zoom: true,
  animate: false,
  width: 400,
  height: 200,
  locale: 'en-US',
}

let el: HTMLElement
let chart: Chart<LineOptions>

beforeEach(() => {
  el = document.createElement('div')
  document.body.appendChild(el)
})

afterEach(() => {
  chart?.destroy()
  el.remove()
})

const create = (config: Partial<ChartConfig<LineOptions>> = {}) => {
  chart = new Chart(el, { ...base, ...config })
  return chart
}
const svg = () => el.querySelector('svg.tc-chart') as SVGSVGElement
const buttons = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.tc-zoom button'))
const view = () => chart.config.view
/** A point of the plot: the category at `index` of what is shown, in the middle of its height. */
const spot = (index: number): [number, number] => {
  const hit = chart.interaction?.hitIndex(index)
  if (!hit) throw new Error(`no category ${index}`)
  return hit.axis === 'y'
    ? [hit.area.x + hit.area.width / 2, hit.y as number]
    : [hit.x, hit.area.y + hit.area.height / 2]
}
const at = (x: number, y: number, more: object = {}) => ({
  clientX: x,
  clientY: y,
  bubbles: true,
  cancelable: true,
  ...more,
})
const pointer = (type: string, [x, y]: [number, number], more: object = {}) =>
  svg().dispatchEvent(
    new PointerEvent(type, at(x, y, { pointerId: 1, pointerType: 'mouse', ...more })),
  )
/** A wheel event at a point (happy-dom leaves the position of a WheelEvent at 0). */
const wheel = ([x, y]: [number, number], init: WheelEventInit) => {
  const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init })
  Object.defineProperties(event, {
    clientX: { value: x },
    clientY: { value: y },
    shiftKey: { value: !!init.shiftKey },
  })
  svg().dispatchEvent(event)
  return event
}
const key = (name: string, more: object = {}) => {
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...more,
  })
  svg().dispatchEvent(event)
  return event
}
const drag = (from: [number, number], to: [number, number], more: object = {}) => {
  pointer('pointerdown', from, more)
  pointer('pointermove', to, more)
  pointer('pointerup', to, more)
}

describe('zoom', () => {
  test('shows nothing and takes no input without the option', () => {
    create({ zoom: false })
    expect(buttons()).toHaveLength(0)
    expect(svg().hasAttribute('data-zoom-axis')).toBe(false)
    expect(wheel(spot(10), { deltaY: -500 }).defaultPrevented).toBe(false)
    drag(spot(4), spot(8))
    key('+')
    expect(view()).toBeUndefined()
  })

  test('leaves other chart types alone', () => {
    const other = new Chart(el, { type: pie, data: [{ name: 'a', value: 1 }], zoom: true } as never)
    expect(el.querySelector('.tc-zoom')).toBeNull()
    other.destroy()
  })

  test('goes by what the chart type says, not by its name', () => {
    // A built-in type under a name of the page keeps its zoom.
    create({ type: { ...line, name: 'sales' } })
    expect(buttons()).toHaveLength(3)
    buttons()[0]?.click()
    expect(view()).toBeDefined()
    chart.destroy()
    // A type of the page named as a built-in one gets none.
    chart = new Chart(el, { ...base, type: { ...pie, name: 'bar' } } as never)
    expect(el.querySelector('.tc-zoom')).toBeNull()
  })

  test('has named buttons that zoom in, out and back', () => {
    create()
    const [zoomIn, zoomOut, reset] = buttons() as [
      HTMLButtonElement,
      HTMLButtonElement,
      HTMLButtonElement,
    ]
    expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual([
      'Zoom in',
      'Zoom out',
      'Reset zoom',
    ])
    expect([zoomIn.disabled, zoomOut.disabled, reset.disabled]).toEqual([false, true, true])
    zoomIn.click()
    // Half of the 19 steps between the first and the last, around the middle.
    expect(view()).toEqual({ start: 5, end: 14 })
    flush()
    expect([zoomIn.disabled, zoomOut.disabled, reset.disabled]).toEqual([false, false, false])
    zoomOut.click()
    expect(view()).toBeUndefined()
    zoomIn.click()
    reset.click()
    expect(view()).toBeUndefined()
  })

  test('stops at the smallest range and disables the button', () => {
    create({ zoom: { min: 5 }, view: { start: 0, end: 5 } })
    const [zoomIn] = buttons() as [HTMLButtonElement]
    zoomIn.click()
    expect(view()).toEqual({ start: 1, end: 5 })
    flush()
    expect(zoomIn.disabled).toBe(true)
    zoomIn.click()
    expect(view()).toEqual({ start: 1, end: 5 })
  })

  test('takes the names of its buttons from the options, and can hide them', () => {
    create({ zoom: { labels: { in: 'Przybliż', out: 'Oddal', reset: 'Wszystko' } } })
    expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual([
      'Przybliż',
      'Oddal',
      'Wszystko',
    ])
    chart.update({ zoom: { controls: false } })
    flush()
    expect(buttons()).toHaveLength(0)
    // The rest still works.
    key('+')
    expect(view()).toEqual({ start: 5, end: 14 })
  })

  test('the wheel zooms around the category under the pointer', () => {
    create()
    const event = wheel(spot(0), { deltaY: -Math.log(2) / 0.002 })
    expect(event.defaultPrevented).toBe(true)
    // Twice as close, and the first category stays at the start.
    expect(view()).toEqual({ start: 0, end: 10 })
    flush()
    wheel(spot(10), { deltaY: -Math.log(2) / 0.002 })
    expect(view()).toEqual({ start: 5, end: 10 })
  })

  test('small steps of the wheel add up', () => {
    create()
    for (let i = 0; i < 4; i++) expect(wheel(spot(10), { deltaY: -4 }).defaultPrevented).toBe(true)
    expect(view()).toBeUndefined()
    // Several steps come before the next frame: the category under the pointer stays the same.
    const pointer = spot(10)
    for (let i = 0; i < 40; i++) wheel(pointer, { deltaY: -4 })
    expect(view()).toEqual({ start: 3, end: 16 })
  })

  test('the wheel leaves the page its scroll when nothing can change', () => {
    create()
    expect(wheel(spot(10), { deltaY: 300 }).defaultPrevented).toBe(false)
    chart.update({ zoom: { wheel: false } })
    expect(wheel(spot(10), { deltaY: -300 }).defaultPrevented).toBe(false)
    expect(view()).toBeUndefined()
  })

  test('the wheel moves the range sideways, or with Shift', () => {
    create({ view: { start: 5, end: 9 } })
    const step = spot(1)[0] - spot(0)[0]
    wheel(spot(2), { deltaX: step })
    expect(view()).toEqual({ start: 6, end: 10 })
    flush()
    wheel(spot(2), { deltaY: -step * 2, shiftKey: true })
    expect(view()).toEqual({ start: 4, end: 8 })
  })

  test('a drag over the plot picks the range, and is no click', () => {
    create({ view: { start: 2, end: 17 } })
    let clicks = 0
    chart.on('click', () => clicks++)
    pointer('pointerdown', spot(3))
    pointer('pointermove', spot(9))
    const selection = el.querySelector('.tc-zoom-selection')
    expect(selection?.parentNode).toBe(svg())
    expect(Number(selection?.getAttribute('width'))).toBeCloseTo(spot(9)[0] - spot(3)[0])
    expect(view()).toEqual({ start: 2, end: 17 })
    // A render in the middle of the drag (a resize, the highlight going) keeps it.
    chart.update({ title: 'Later' })
    flush()
    expect(el.querySelector('.tc-zoom-selection')?.parentNode).toBe(svg())
    pointer('pointerup', spot(9))
    svg().dispatchEvent(new MouseEvent('click', at(...spot(9))))
    expect(el.querySelector('.tc-zoom-selection')).toBeNull()
    // Categories 3 to 9 of what was shown, which started at 2.
    expect(view()).toEqual({ start: 5, end: 11 })
    expect(clicks).toBe(0)
  })

  test('a press that does not move stays a click', () => {
    create()
    let clicks = 0
    chart.on('click', () => clicks++)
    pointer('pointerdown', spot(3))
    pointer('pointerup', spot(3))
    svg().dispatchEvent(new MouseEvent('click', at(...spot(3))))
    expect(view()).toBeUndefined()
    expect(clicks).toBe(1)
  })

  test('a drag from right to left picks the same range', () => {
    create()
    drag(spot(12), spot(6))
    expect(view()).toEqual({ start: 6, end: 12 })
  })

  test('a drag with Shift keeps the length of the range on a time axis with a gap', () => {
    // Days 1 to 10, and 31 to 40.
    const dates = Array.from({ length: 20 }, (_, i) => new Date(2026, 0, i < 10 ? i + 1 : i + 21))
    create({
      x: { type: 'time' },
      data: { labels: dates, series: [{ name: 'A', values: dates.map((_, i) => i) }] },
      view: { start: 0, end: 12 },
    })
    // Four days to the left: the range ends at day 37, and starts at day 5.
    drag(spot(5), spot(1), { shiftKey: true })
    expect(view()).toEqual({ start: 4, end: 16 })
    chart.update({ view: { start: 0, end: 12 } })
    flush()
    // Further than the data goes: it stops at the end, as long as before.
    drag(spot(10), spot(2), { shiftKey: true })
    expect(view()).toEqual({ start: 7, end: 19 })
  })

  test('a drag with Shift moves the range', () => {
    create({ view: { start: 5, end: 9 } })
    // Two categories to the left with the pointer: two further into the data.
    drag(spot(3), spot(1), { shiftKey: true })
    expect(view()).toEqual({ start: 7, end: 11 })
    expect(el.querySelector('.tc-zoom-selection')).toBeNull()
  })

  test('a double click shows everything again', () => {
    create({ view: { start: 5, end: 9 } })
    svg().dispatchEvent(new MouseEvent('dblclick', at(...spot(2))))
    expect(view()).toBeUndefined()
  })

  test('the keys zoom, reset and move the range', () => {
    create()
    svg().focus()
    expect(key('+').defaultPrevented).toBe(true)
    expect(view()).toEqual({ start: 5, end: 14 })
    key('ArrowRight', { shiftKey: true })
    expect(view()).toEqual({ start: 6, end: 15 })
    key('ArrowLeft', { shiftKey: true })
    key('ArrowLeft', { shiftKey: true })
    expect(view()).toEqual({ start: 4, end: 13 })
    key('-')
    expect(view()).toBeUndefined()
    key('+')
    key('0')
    expect(view()).toBeUndefined()
    // Other keys are left to the chart.
    expect(key('a').defaultPrevented).toBe(false)
  })

  test('two fingers moving apart zoom in', () => {
    create()
    const [x, y] = spot(10)
    pointer('pointerdown', [x - 20, y], { pointerId: 1, pointerType: 'touch' })
    pointer('pointerdown', [x + 20, y], { pointerId: 2, pointerType: 'touch' })
    pointer('pointermove', [x + 60, y], { pointerId: 2, pointerType: 'touch' })
    pointer('pointerup', [x + 60, y], { pointerId: 2, pointerType: 'touch' })
    pointer('pointerup', [x - 20, y], { pointerId: 1, pointerType: 'touch' })
    const { start, end } = view() as { start: number; end: number }
    expect(end - start).toBeLessThan(19)
    expect(el.querySelector('.tc-zoom-selection')).toBeNull()
  })

  test('two fingers moving together move the range', () => {
    create({ view: { start: 5, end: 10 } })
    const [x, y] = spot(3)
    const step = spot(1)[0] - spot(0)[0]
    const touch = (type: string, at: number, pointerId: number) =>
      pointer(type, [at, y], { pointerId, pointerType: 'touch' })
    touch('pointerdown', x - 40, 1)
    touch('pointerdown', x + 40, 2)
    for (let i = 1; i <= 4; i++) {
      touch('pointermove', x - 40 - (i * step) / 2, 1)
      touch('pointermove', x + 40 - (i * step) / 2, 2)
      flush()
    }
    expect(view()).toEqual({ start: 7, end: 12 })
  })

  test('two fingers moving together over everything leave everything in view', () => {
    create()
    const [x, y] = spot(10)
    const touch = (type: string, at: number, pointerId: number) =>
      pointer(type, [at, y], { pointerId, pointerType: 'touch' })
    touch('pointerdown', x - 20, 1)
    touch('pointerdown', x + 20, 2)
    for (let i = 1; i <= 4; i++) {
      touch('pointermove', x - 20 + i * 8, 1)
      touch('pointermove', x + 20 + i * 8, 2)
      flush()
    }
    expect(view()).toBeUndefined()
  })

  test('horizontal bars zoom along y', () => {
    const bars = new Chart<BarOptions>(el, {
      ...(base as object),
      type: bar,
      orientation: 'horizontal',
    } as ChartConfig<BarOptions>)
    chart = bars as never
    expect(svg().getAttribute('data-zoom-axis')).toBe('y')
    drag(spot(4), spot(9))
    expect(view()).toEqual({ start: 4, end: 9 })
  })

  test('cleans up on destroy', () => {
    create()
    chart.destroy()
    expect(el.querySelector('.tc-zoom')).toBeNull()
    expect(el.hasAttribute('data-tabler-overlay')).toBe(false)
  })
})
