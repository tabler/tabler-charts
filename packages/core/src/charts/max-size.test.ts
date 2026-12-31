import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, type ChartType } from '../chart.ts'
import { chartInteraction, findByClass } from '../test-utils.ts'
import '../slice-labels.ts'
import { gauge } from './gauge.ts'
import { parliament } from './parliament.ts'
import { donut, pie } from './pie.ts'
import { radar } from './radar.ts'
import { radialBar } from './radial-bar.ts'

const slices = [
  { name: 'A', value: 50 },
  { name: 'B', value: 30 },
]
const TYPES: [string, ChartType<never>, unknown][] = [
  ['pie', pie, slices],
  ['donut', donut, slices],
  ['gauge', gauge, slices],
  ['radialBar', radialBar, slices],
  ['radar', radar, { labels: ['a', 'b', 'c', 'd'], series: [{ name: 'A', values: [1, 2, 3, 4] }] }],
  ['parliament', parliament, [{ name: 'A', seats: 60 }]],
]
const size = { width: 400, height: 300 }

const config = (type: ChartType<never>, data: unknown, options: object) =>
  ({ type, data, id: 'm', locale: 'en-US', ...options }) as unknown as ChartConfig<object>

/** The square around the circle a chart is drawn on. */
const circle = (type: ChartType<never>, data: unknown, options: object, box = size) => {
  const hit = chartInteraction(config(type, data, options), box, 'm').hitIndex(0)
  if (!hit?.area) throw new Error('no area')
  return hit.area
}

describe('maxSize', () => {
  describe.each(TYPES)('%s', (_, type, data) => {
    test('limits the diameter', () => {
      const { width, height } = circle(type, data, { maxSize: 120 })
      expect(width).toBeLessThanOrEqual(120.01)
      expect(width).toBeGreaterThan(105)
      expect(height).toBeCloseTo(width)
    })

    test('changes nothing where the chart is smaller anyway, or without a usable value', () => {
      const free = circle(type, data, {})
      for (const maxSize of [2000, 0, -50, undefined, null])
        expect(circle(type, data, { maxSize })).toEqual(free)
      const box = { width: 90, height: 90 }
      expect(circle(type, data, { maxSize: 120 }, box)).toEqual(circle(type, data, {}, box))
    })
  })

  test('keeps the circle in the middle of the chart', () => {
    for (const [, type, data] of TYPES.slice(0, 3)) {
      const { x, y, width, height } = circle(type, data, { maxSize: 120 })
      expect(x + width / 2).toBeCloseTo(200)
      expect(y + height / 2).toBeCloseTo(150)
    }
  })

  test('centers a dial by its outline, not by the circle it is cut from', () => {
    const { y, height } = circle(gauge as ChartType<never>, 50, {
      maxSize: 120,
      startAngle: -90,
      angle: 180,
      center: false,
    })
    // A half ring is 60px tall: 120px of space above and below.
    expect(y).toBeCloseTo(120)
    expect(y + height / 2).toBeCloseTo(180)
  })

  test('keeps the slice labels next to a smaller pie', () => {
    const node = buildChart(
      config(pie as ChartType<never>, slices, { maxSize: 100, labels: true }),
      size,
      'm',
    )
    const lines = findByClass(node, 'tc-slice-label-line')
    expect(lines).toHaveLength(2)
    const { x, y, width, height } = circle(pie as ChartType<never>, slices, {
      maxSize: 100,
      labels: true,
    })
    for (const line of lines) {
      const [, x1, y1] = String(line.attrs.d).match(/^M(-?[\d.]+),(-?[\d.]+)L/) ?? []
      const distance = Math.hypot(Number(x1) - (x + width / 2), Number(y1) - (y + height / 2))
      expect(distance).toBeCloseTo(50 - 6, 0)
    }
  })
})
