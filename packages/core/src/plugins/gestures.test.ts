// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Chart } from '../chart.ts'
import { type GestureHandlers, type Gestures, gestures } from './gestures.ts'

/** The module needs no chart, only an element and a highlight to clear. */
let host: HTMLElement
let drags: Gestures
const clearHighlight = vi.fn()
const reached = vi.fn()

const install = (more: Partial<GestureHandlers> = {}) => {
  const on = {
    at: vi.fn((event: PointerEvent): [number, number] => [event.clientX, event.clientY]),
    distance: (a: readonly number[], b: readonly number[]) =>
      Math.abs((a[0] as number) - (b[0] as number)),
    press: vi.fn(() => true),
    drag: vi.fn(),
    drop: vi.fn(),
    end: vi.fn(),
    ...more,
  }
  drags = gestures({ element: host, clearHighlight } as unknown as Chart<object>, on)
  host.addEventListener('pointermove', reached)
  host.addEventListener('click', reached)
  return on
}
const fire = (type: string, x: number, more: object = {}, target: EventTarget = host) =>
  target.dispatchEvent(
    new PointerEvent(type, { pointerId: 1, clientX: x, clientY: 0, bubbles: true, ...more }),
  )

beforeEach(() => {
  vi.clearAllMocks()
  host = document.createElement('div')
  document.body.append(host)
})
afterEach(() => {
  drags.destroy()
  host.remove()
})

test('a press that barely moves is a click, and reaches the chart', () => {
  const on = install()
  fire('pointerdown', 10)
  fire('pointermove', 13)
  expect(drags.active()).toBe(false)
  fire('pointerup', 13, {}, document)
  fire('click', 13)
  expect(reached).toHaveBeenCalledTimes(2)
  expect(on.drag).not.toHaveBeenCalled()
  expect(on.drop).not.toHaveBeenCalled()
  expect(on.end).toHaveBeenCalledWith(false)
})

test('a drag stays out of the highlight, and its click is no click', () => {
  const on = install()
  fire('pointerdown', 10)
  fire('pointermove', 14)
  fire('pointermove', 20)
  expect(drags.active()).toBe(true)
  expect(vi.mocked(on.drag).mock.calls).toEqual([
    [
      [14, 0],
      [10, 0],
    ],
    [
      [20, 0],
      [14, 0],
    ],
  ])
  expect(clearHighlight).toHaveBeenCalledTimes(2)
  fire('pointerup', 20, {}, document)
  expect(on.drop).toHaveBeenCalledWith([20, 0])
  expect(on.end).toHaveBeenCalledWith(true)
  expect(drags.active()).toBe(false)
  fire('click', 20)
  expect(reached).not.toHaveBeenCalled()
  // Only that one click.
  fire('click', 20)
  expect(reached).toHaveBeenCalledTimes(1)
})

test('a drag the browser takes away ends without a drop', () => {
  const on = install()
  fire('pointerdown', 10)
  fire('pointermove', 30)
  fire('pointercancel', 30, {}, document)
  expect(on.drop).not.toHaveBeenCalled()
  expect(on.end).toHaveBeenCalledWith(true)
})

test('two fingers pinch, around the point between them', () => {
  const pinch = vi.fn()
  const on = install({ pinch })
  fire('pointerdown', 10)
  fire('pointerdown', 30, { pointerId: 2 })
  expect(vi.mocked(on.press).mock.calls.map((call) => call[2])).toEqual([true, false])
  fire('pointermove', 50, { pointerId: 2 })
  expect(pinch).toHaveBeenCalledWith(2, [30, 0], [20, 0])
  expect(on.drag).not.toHaveBeenCalled()
  fire('pointerup', 10, {}, document)
  expect(on.end).not.toHaveBeenCalled()
  fire('pointerup', 50, { pointerId: 2 }, document)
  expect(on.end).toHaveBeenCalledTimes(1)
})

test('two fingers that move together drag, and are as far apart as before in the end', () => {
  const pinch = vi.fn()
  install({ pinch })
  fire('pointerdown', 0)
  fire('pointerdown', 100, { pointerId: 2 })
  for (const by of [10, 20]) {
    fire('pointermove', by)
    fire('pointermove', 100 + by, { pointerId: 2 })
  }
  const calls = pinch.mock.calls as [number, number[], number[]][]
  // The factor counts from the start, so nothing adds up.
  expect(calls.map(([factor]) => factor)).toEqual([0.9, 1, 0.9, 1])
  const moved = calls.reduce(
    (sum, [, now, was]) => sum + (now[0] as number) - (was[0] as number),
    0,
  )
  expect(moved).toBe(20)
  // A third finger is left alone.
  fire('pointerdown', 500, { pointerId: 3 })
  fire('pointermove', 600, { pointerId: 3 })
  expect(pinch).toHaveBeenCalledTimes(4)
})

test('fingers level along the axis do not magnify with every shake', () => {
  const pinch = vi.fn()
  install({ pinch })
  fire('pointerdown', 50)
  fire('pointerdown', 50, { pointerId: 2 })
  fire('pointermove', 55, { pointerId: 2 })
  expect(pinch).toHaveBeenLastCalledWith(1, [52.5, 0], [50, 0])
})

test('without a pinch, a second finger is left alone', () => {
  const on = install()
  fire('pointerdown', 10)
  fire('pointerdown', 30, { pointerId: 2 })
  expect(on.press).toHaveBeenCalledTimes(1)
  fire('pointermove', 90, { pointerId: 2 })
  expect(on.drag).not.toHaveBeenCalled()
})

test('other buttons of a mouse, and a press turned down, drag nothing', () => {
  const on = install({ press: () => false })
  fire('pointerdown', 10)
  fire('pointermove', 40)
  fire('pointerdown', 10, { pointerType: 'mouse', button: 2 })
  fire('pointermove', 40)
  expect(on.drag).not.toHaveBeenCalled()
  expect(reached).toHaveBeenCalledTimes(2)
})

test('destroy() lets go in the middle of a drag', () => {
  const on = install()
  fire('pointerdown', 10)
  drags.destroy()
  fire('pointermove', 40)
  fire('pointerup', 40, {}, document)
  expect(on.drag).not.toHaveBeenCalled()
  expect(on.end).not.toHaveBeenCalled()
})
