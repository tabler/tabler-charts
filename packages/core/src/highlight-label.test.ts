// @vitest-environment happy-dom
/** A highlight that is not the pointer's stays on its category, not on its place. */
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { ChartConfig } from './chart.ts'
import { Chart } from './chart-default.ts'
import { line } from './charts/line.ts'
import { pie } from './charts/pie.ts'
import { scatter } from './charts/scatter.ts'
import './index.ts'
import './zoom.ts'
import { flush } from './scheduler.ts'

const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
const series = [{ name: 'A', values: [1, 2, 3, 4, 5, 6] }]
let el: HTMLElement
let chart: Chart<object>

const make = (config: object) => {
  chart = new Chart(el, {
    type: line,
    data: { labels, series },
    width: 400,
    height: 200,
    locale: 'en-US',
    ...config,
  } as unknown as ChartConfig<object>)
}
const update = (options: object) => {
  chart.update(options as never)
  flush()
}
const svg = () => el.querySelector('svg.tc-chart') as SVGSVGElement
const key = (name: string) => {
  svg().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
  flush()
}
const tip = () => el.querySelector('.tc-tooltip[data-visible]')?.textContent ?? null

beforeEach(() => {
  el = document.createElement('div')
  document.body.append(el)
})
afterEach(() => {
  chart.destroy()
  el.remove()
})

describe('the highlight stays on its category', () => {
  test('when the chart is zoomed', () => {
    make({ zoom: true })
    for (let i = 0; i < 4; i++) key('ArrowRight')
    expect(tip()).toContain('Apr')
    key('+')
    expect(chart.config).toHaveProperty('view.start')
    expect(tip()).toContain('Apr')
    // The next key goes on from there.
    key('ArrowRight')
    expect(tip()).toContain('May')
  })

  test('when live data moves', () => {
    make({})
    chart.highlightIndex(3)
    update({ data: { labels: [...labels.slice(1), 'Jul'], series } })
    expect(chart.active).toMatchObject({ index: 2, label: 'Apr' })
  })

  test('when a slice before it is hidden', () => {
    const data = ['x', 'y', 'z'].map((name, i) => ({ name, value: i + 1 }))
    make({ type: pie, data, sort: false })
    chart.highlightLabel('y')
    chart.toggleSeries('x')
    flush()
    expect(chart.active?.label).toBe('y')
  })

  test('labels that repeat keep their place', () => {
    const points = [1, 2, 3].map((x) => ({ x, y: x }))
    make({ type: scatter, data: { series: [{ name: 'A', points }] } })
    chart.highlightIndex(1)
    update({ data: { series: [{ name: 'A', points: points.map((p) => ({ ...p, y: 9 })) }] } })
    expect(chart.active?.index).toBe(1)
  })
})

describe('a category out of view', () => {
  test('has no highlight, and gets it back in view', () => {
    make({})
    const hovers: unknown[] = []
    chart.highlightIndex(1)
    chart.on('hover', ({ hit }) => hovers.push(hit?.label ?? null))
    flush()
    update({ view: { start: 3, end: 5 } })
    expect(chart.active).toBeNull()
    expect(tip()).toBeNull()
    update({ view: undefined })
    expect(tip()).toContain('Feb')
    expect(hovers).toEqual([null, 'Feb'])
  })

  test('does not come back after Escape, or when the focus leaves', () => {
    make({})
    for (const leave of [
      () => key('Escape'),
      () => svg().dispatchEvent(new FocusEvent('focusout', { bubbles: true })),
    ]) {
      key('Home')
      update({ view: { start: 3, end: 5 } })
      leave()
      update({ view: undefined })
      expect(chart.active).toBeNull()
    }
  })
})

describe('highlightLabel()', () => {
  test('highlights by label, with a series, and takes a date', () => {
    make({})
    expect(chart.highlightLabel('Mar', 0)).toMatchObject({ index: 2, seriesIndex: 0 })
    const days = labels.map((_, i) => new Date(Date.UTC(2026, 0, i + 1)))
    update({ data: { labels: days, series }, x: { type: 'time' } })
    expect(chart.highlightLabel(new Date(Date.UTC(2026, 0, 5)))?.index).toBe(4)
  })

  test('a label the chart does not have clears, until it has it', () => {
    make({})
    chart.highlightIndex(0)
    expect(chart.highlightLabel('Jul')).toBeNull()
    expect(chart.active).toBeNull()
    update({ data: { labels: [...labels.slice(1), 'Jul'], series } })
    expect(chart.active?.label).toBe('Jul')
    chart.clearHighlight()
    flush()
    update({ data: { labels, series } })
    expect(chart.active).toBeNull()
  })
})
