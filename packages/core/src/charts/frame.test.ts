import { describe, expect, test } from 'vitest'
import type { RenderContext } from '../chart.ts'
import { axisSize, axisTitleSize, type Tick } from '../components/axis.ts'
import { estimateTextWidth } from '../layout.ts'
import { type AxisFrameOptions, axisFrame } from './frame.ts'

const ticks = (...labels: string[]): Tick[] =>
  labels.map((label) => ({ value: label, position: 0, label }))
const none = { ticks: [] }
const half = (label: string) => Math.ceil(estimateTextWidth(label, 12) / 2)

/** The space left on each side of the plot, in a chart of 400 × 200. */
const margins = (options: Partial<AxisFrameOptions>, rtl = false) => {
  const ctx = { width: 400, height: 200, fontSize: 12, rtl } as RenderContext
  const { area } = axisFrame(ctx, { start: none, below: none, ...options })
  return {
    top: area.y,
    right: 400 - area.x - area.width,
    bottom: 200 - area.y - area.height,
    left: area.x,
  }
}

describe('axisFrame()', () => {
  test('leaves a little space where no axis stands', () => {
    expect(margins({})).toEqual({ top: 4, right: 8, bottom: 4, left: 8 })
    expect(margins({ edge: 0 })).toEqual({ top: 0, right: 0, bottom: 0, left: 0 })
    expect(margins({ padding: 10 })).toEqual({ top: 14, right: 18, bottom: 14, left: 18 })
  })

  test('makes room for labels and titles, on the side each axis stands', () => {
    const start = { ticks: ticks('1,000', '20'), title: 'Amount' }
    const end = { ticks: ticks('100%') }
    const left = axisSize('left', start.ticks, 12) + axisTitleSize('Amount', 12)
    const right = axisSize('right', end.ticks, 12)
    expect(margins({ start, end })).toMatchObject({ left, right })
    expect(margins({ start, end }, true)).toMatchObject({ left: right, right: left })
  })

  test('labels on the corners get half a line, below too when there is no axis', () => {
    const start = { ticks: ticks('0', '10') }
    expect(margins({ start, corners: true })).toMatchObject({ top: 8, bottom: 8 })
    expect(margins({ start })).toMatchObject({ top: 4, bottom: 4 })
    const below = { ticks: ticks('a') }
    expect(margins({ start, corners: true, below }).bottom).toBe(
      axisSize('bottom', below.ticks, 12),
    )
  })

  test('the outer labels below stay inside the chart, whichever way the axis runs', () => {
    const below = { ticks: ticks('A long first label', 'b', 'Last one here') }
    const [first, last] = [half('A long first label'), half('Last one here')]
    expect(margins({ below })).toMatchObject({ left: first, right: last })
    expect(margins({ below }, true)).toMatchObject({ left: last, right: first })
    expect(margins({ below: { ...below, backwards: true } })).toMatchObject({
      left: last,
      right: first,
    })
  })

  test('on bands only what is wider than a band needs room', () => {
    const below = { ticks: ticks('A long first label', 'A long last label') }
    expect(margins({ below: { ...below, bands: 2 } })).toMatchObject({ left: 8, right: 8 })
    const narrow = margins({ below: { ...below, bands: 20 } })
    expect(narrow.left).toBeGreaterThan(8)
    expect(narrow.left).toBeLessThan(half('A long first label'))
  })

  test('marks on the edge and what stands above the plot get their space', () => {
    expect(margins({ overhang: 26 })).toEqual({ top: 26, right: 26, bottom: 26, left: 26 })
    expect(margins({ above: 30 })).toMatchObject({ top: 30, bottom: 4 })
  })

  test('never places a plot of negative size', () => {
    const ctx = { width: 10, height: 5, fontSize: 12 } as RenderContext
    const { area } = axisFrame(ctx, {
      start: { ticks: ticks('1,000,000') },
      below: { ticks: ticks('label'), bands: 0 },
    })
    expect([area.width, area.height]).toEqual([0, 0])
  })
})
