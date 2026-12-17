// @vitest-environment happy-dom
import { afterEach, describe, expect, test } from 'vitest'
import type { ChartConfig } from './chart.ts'
import { Chart } from './chart-default.ts'
import { line } from './charts/line.ts'
import { percentageBar } from './charts/percentage-bar.ts'
import './hydrate.ts'
import { renderContainer } from './render-container.ts'

const data = {
  labels: ['a', 'b', 'c'],
  series: [
    { name: 'A', values: [1, 2, 3] },
    { name: 'B', values: [3, 2, 1] },
  ],
}
const config = (options: object = {}) =>
  ({ type: line, id: 'ssr', locale: 'en-US', data, ...options }) as ChartConfig<object>

let chart: Chart<object> | undefined
afterEach(() => {
  chart?.destroy()
  chart = undefined
  document.body.innerHTML = ''
})

/** The element of a chart with the markup of the server in it. */
function host(options: ChartConfig<object>): HTMLElement {
  const el = document.createElement('div')
  const { html, attributes } = renderContainer(options)
  el.innerHTML = html
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value)
  document.body.append(el)
  return el
}
/** What stands in the element, in order. */
const parts = (el: Element) =>
  Array.from(el.children).map((child) => child.getAttribute('class')?.split(' ')[0])

describe('renderContainer()', () => {
  test.each([
    ['above', {}, undefined],
    ['below', { legend: { position: 'bottom' } }, undefined],
    ['on the right', { legend: { position: 'right' } }, 'end'],
    ['on the left', { legend: { position: 'left' } }, 'start'],
  ])('puts a legend %s where the browser puts it', (_, options, mark) => {
    const el = host(config({ width: 300, height: 150, table: 'visible', ...options }))
    const before = Array.from(el.children)
    const order = parts(el)
    const legend = el.querySelector('.tc-legend')?.outerHTML
    expect(order).toHaveLength(3)
    expect(el.getAttribute('data-tabler-legend') ?? undefined).toBe(mark)
    chart = new Chart(el, config({ width: 300, height: 150, table: 'visible', ...options }))
    // The very same elements, in the same places.
    for (const child of before) expect(child.parentNode).toBe(el)
    expect(parts(el).slice(0, 3)).toEqual(order)
    expect(el.getAttribute('data-tabler-legend') ?? undefined).toBe(mark)
    expect(el.querySelector('.tc-legend')?.outerHTML.replace(' dir=""', '')).toBe(legend)
  })

  test('a right-to-left chart has its legend on the mirrored side', () => {
    const { html, attributes } = renderContainer(
      config({ rtl: true, legend: { position: 'right' } }),
    )
    expect(html).toContain('dir="rtl" data-position="left"')
    expect(attributes).toEqual({ 'data-tabler-legend': 'end' })
  })

  test('an auto legend waits below the chart for the browser to measure it', () => {
    const { html, attributes } = renderContainer(config({ legend: { position: 'auto' } }))
    expect(html).toContain('data-position="bottom"')
    expect(attributes).toEqual({})
  })

  test('leaves out a legend that is not shown and a table for screen readers', () => {
    const el = host(config({ legend: false }))
    expect(parts(el)).toEqual(['tc-chart'])
    expect(parts(host(config({ table: 'visible' })))).toContain('tc-table-wrap')
  })

  test('shows series hidden by default as hidden', () => {
    const [a, b] = data.series
    const el = host(config({ data: { ...data, series: [a, { ...b, hidden: true }] } }))
    expect(el.querySelectorAll('.tc-legend-item-hidden')).toHaveLength(1)
    expect(el.querySelectorAll('.tc-line')).toHaveLength(1)
  })

  test('a chart whose height follows its width scales until it is laid out', () => {
    const fluid = (options: object) =>
      renderContainer(config(options)).html.match(/ data-fluid="(\w+)"/)?.[1]
    expect(fluid({})).toBe('scale')
    expect(fluid({ aspectRatio: 3.7 })).toBe('scale')
    // As high in every container, also by the type's own height.
    expect(fluid({ height: 200 })).toBe('fill')
    expect(fluid({ height: 240, legend: { withinHeight: true } })).toBe('fill')
    expect(fluid({ type: percentageBar, data: [{ name: 'A', value: 1 }] })).toBe('fill')
    expect(fluid({ width: 400 })).toBeUndefined()
    expect(fluid({ height: 'container' })).toBeUndefined()
    const el = host(config())
    chart = new Chart(el, config())
    expect(el.querySelector('[data-fluid]')).toBeNull()
  })

  test('takes the size of the element when it is known', () => {
    expect(renderContainer(config(), { width: 900 }).html).toContain('viewBox="0 0 900 450"')
  })

  test('a legend within the height takes a row from the chart', () => {
    const { html } = renderContainer(
      config({ width: 300, height: 240, legend: { withinHeight: true } }),
    )
    expect(html).toContain('viewBox="0 0 300 211"')
  })
})
