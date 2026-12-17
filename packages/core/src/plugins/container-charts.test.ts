// @vitest-environment happy-dom
/** Two charts in one container, and marks a reader hid: what belongs to which. */
import { afterEach, expect, test } from 'vitest'
import type { ChartConfig } from '../chart.ts'
import { Chart } from '../chart-default.ts'
import { heatmap } from '../charts/heatmap.ts'
import { line } from '../charts/line.ts'
import { sparkline } from '../charts/sparkline.ts'
import '../index.ts'
import { flush } from '../scheduler.ts'

const charts: Chart<object>[] = []
afterEach(() => {
  for (const chart of charts.splice(0)) chart.destroy()
  document.body.innerHTML = ''
})
const make = (
  config: object,
  el: HTMLElement = document.body.appendChild(document.createElement('div')),
) => {
  const chart = new Chart(el, {
    width: 400,
    height: 200,
    locale: 'en-US',
    animate: false,
    ...config,
  } as ChartConfig<object>)
  charts.push(chart)
  flush()
  return chart
}

test('a small chart before the svg leaves the pointer and the keys to their own chart', () => {
  const data = { labels: ['x', 'y', 'z'], series: [{ name: 'A', values: [1, 2, 3] }] }
  const chart = make({ type: line, data })
  const inset = document.createElement('div')
  chart.element.prepend(inset)
  const small = make({ type: sparkline, data: [1, 2, 3], keyboard: true }, inset)
  const svgOf = (of: Chart<object>) => of.element.querySelector(':scope > svg') as SVGSVGElement
  svgOf(chart).getBoundingClientRect = () => new DOMRect(0, 0, 400, 200)

  let clicks = 0
  chart.on('click', () => clicks++)
  const at = { bubbles: true, clientX: 200, clientY: 100 }
  svgOf(chart).dispatchEvent(new PointerEvent('pointermove', at))
  svgOf(chart).dispatchEvent(new MouseEvent('click', at))
  expect([chart.active?.index, clicks]).toEqual([1, 1])

  chart.clearHighlight()
  svgOf(small).dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
  expect([small.active?.index, chart.active]).toEqual([2, null])
})

test('a heatmap cell of a hidden range loses its number too', () => {
  const chart = make({
    type: heatmap,
    data: { labels: ['x', 'y'], series: [{ name: 'r', values: [1, 9] }] },
    ranges: [
      { to: 5, name: 'Low', color: 'green' },
      { from: 5, name: 'High', color: 'red' },
    ],
    valueLabels: true,
  })
  const labels = () =>
    [...chart.element.querySelectorAll('.tc-value-label')].map((label) => label.textContent)
  expect(labels()).toEqual(['1', '9'])
  chart.toggleSeries('Low')
  flush()
  expect(labels()).toEqual(['9'])
  // The tooltip still tells what is there.
  expect(chart.interaction?.hitIndex(0)?.items[0]?.text).toBe('1 · Low')
})

test('`destroyed` tells when a chart is gone, also when another took its element', () => {
  const data = { labels: ['x'], series: [{ name: 'A', values: [1] }] }
  const first = make({ type: line, data })
  expect(first.destroyed).toBe(false)
  const second = make({ type: line, data }, first.element)
  expect([first.destroyed, second.destroyed]).toEqual([true, false])
})
