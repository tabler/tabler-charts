// @vitest-environment happy-dom
/** What lies over a chart: it is not the chart to the pointer, and shares one positioned container. */
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { ChartConfig } from '../chart.ts'
import { Chart } from '../chart.ts'
import { line } from '../charts/line.ts'
import '../export.ts'
import { flush } from '../scheduler.ts'
import '../zoom.ts'
import { useContainer } from './container.ts'
import { defaultPlugins, download, tooltip } from './index.ts'

const base = {
  type: line,
  width: 400,
  height: 200,
  locale: 'en-US',
  animate: false,
  data: {
    labels: ['a', 'b', 'c', 'd'],
    series: [
      { name: 'A', values: [1, 2, 3, 4] },
      { name: 'B', values: [4, 3, 2, 1] },
    ],
  },
} as ChartConfig<object>

let el: HTMLElement
let chart: Chart<object>

beforeEach(() => {
  el = document.createElement('div')
  document.body.append(el)
})

afterEach(() => {
  chart?.destroy()
  el.remove()
})

describe('the pointer', () => {
  const fire = (target: Element, type: string) =>
    target.dispatchEvent(
      new PointerEvent(type, { clientX: 200, clientY: 100, bubbles: true, pointerType: 'mouse' }),
    )

  test.each([
    ['the zoom buttons', '.tc-zoom button', { zoom: true }],
    ['the download menu', '.tc-download-toggle', { download: true }],
    ['the legend', '.tc-legend-item', {}],
    ['something of the page', '.mine', {}],
  ])('over %s is off the chart', (_, selector, options) => {
    chart = new Chart(el, { ...base, ...options }, defaultPlugins())
    const mine = document.createElement('div')
    mine.className = 'mine'
    el.append(mine)
    let clicks = 0
    chart.on('click', () => clicks++)
    const svg = el.querySelector('svg.tc-chart') as Element
    fire(svg, 'pointermove')
    expect(chart.active).not.toBeNull()
    fire(svg, 'click')
    expect(clicks).toBe(1)
    const over = el.querySelector(selector) as Element
    fire(over, 'pointermove')
    expect(chart.active).toBeNull()
    fire(over, 'click')
    expect(clicks).toBe(1)
  })

  test('over a mark, or the element itself, is on the chart', () => {
    chart = new Chart(el, base, defaultPlugins())
    for (const target of [el.querySelector('.tc-line') as Element, el]) {
      chart.clearHighlight()
      fire(target, 'pointermove')
      expect(chart.active).not.toBeNull()
    }
  })
})

describe('the mark on the container', () => {
  const positioned = () => el.hasAttribute('data-tabler-overlay')

  test('stays until the last plugin gives it up', () => {
    const one = useContainer(el)
    const two = useContainer(el)
    one()
    expect(positioned()).toBe(true)
    two()
    expect(positioned()).toBe(false)
  })

  test('leaves the class to the page, and stays when the page sets it', () => {
    el.className = 'tc-container card'
    const release = useContainer(el)
    expect(el.className).toBe('tc-container card')
    el.className = 'card active'
    expect(positioned()).toBe(true)
    release()
    expect(el.className).toBe('card active')
  })

  test.each([
    ['download first', () => [download(), tooltip()]],
    ['tooltip first', () => [tooltip(), download()]],
  ])('turning the download off keeps it for the tooltip, %s', (_, plugins) => {
    chart = new Chart(el, { ...base, download: true }, plugins())
    chart.update({ download: false } as never)
    flush()
    expect(el.querySelector('.tc-download')).toBeNull()
    expect(positioned()).toBe(true)
    chart.destroy()
    expect(positioned()).toBe(false)
  })

  test('goes with the zoom buttons', () => {
    const zoom = defaultPlugins().filter((plugin) => plugin.name === 'zoom')
    chart = new Chart(el, { ...base, zoom: true } as ChartConfig<object>, zoom)
    expect(positioned()).toBe(true)
    chart.update({ zoom: false } as never)
    flush()
    expect(positioned()).toBe(false)
  })
})
