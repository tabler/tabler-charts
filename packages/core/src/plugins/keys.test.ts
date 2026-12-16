// @vitest-environment happy-dom
/** Shortcuts of the browser and the system stay theirs on a chart in focus. */
import { afterEach, describe, expect, test } from 'vitest'
import type { ChartConfig } from '../chart.ts'
import { Chart, flush, line, map } from '../index.ts'
import '../export.ts'
import '../zoom.ts'

const labels = Array.from({ length: 20 }, (_, i) => `d${i}`)
const lines = {
  type: line,
  data: { labels, series: [{ name: 'A', values: labels.map((_, i) => i) }] },
}
const shape = { name: 'A', path: 'M0 0H50V50H0Z' }
const regions = {
  type: map,
  map: { width: 100, height: 50, regions: { A: shape } },
  data: { A: 1 },
}

let chart: Chart<object> | undefined
afterEach(() => {
  chart?.destroy()
  document.body.replaceChildren()
})

const create = (config: object) => {
  const el = document.createElement('div')
  document.body.append(el)
  chart = new Chart(el, {
    width: 500,
    height: 200,
    animate: false,
    ...config,
  } as ChartConfig<object>)
  flush()
  return el
}
const press = (target: Element | null, key: string, more: object) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more })
  target?.dispatchEvent(event)
  flush()
  return event.defaultPrevented
}

describe.each([
  ['the highlight', lines, 'svg.tc-chart', ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Home', 'End']],
  [
    'zoom',
    { ...lines, zoom: true, view: { start: 5, end: 9 } },
    'svg.tc-chart',
    ['+', '=', '-', '0'],
  ],
  ['brush', { ...lines, brush: true, selection: { start: 5, end: 9 } }, 'svg.tc-chart', ['0']],
  ['a map', { ...regions, zoom: true }, 'svg.tc-chart', ['+', '=', '-', '0']],
  [
    'the download menu',
    { ...lines, download: true },
    '.tc-download-toggle',
    ['ArrowDown', 'ArrowUp'],
  ],
] as const)('keys of %s', (_, config, target, keys) => {
  test.each(['ctrlKey', 'metaKey', 'altKey'])('with %s stay with the browser', (modifier) => {
    const el = create(config)
    const before = el.innerHTML
    for (const key of keys) {
      expect(press(el.querySelector(target), key, { [modifier]: true }), key).toBe(false)
      expect(el.innerHTML, key).toBe(before)
    }
  })

  test('work alone', () => {
    const el = create(config)
    for (const key of keys) expect(press(el.querySelector(target), key, {}), key).toBe(true)
  })
})

test('Shift with an arrow moves the range, but not with Alt or Cmd', () => {
  const view = { start: 5, end: 9 }
  const el = create({ ...lines, zoom: true, view })
  const svg = el.querySelector('svg.tc-chart')
  for (const more of [{ altKey: true }, { metaKey: true }, { ctrlKey: true }]) {
    expect(press(svg, 'ArrowRight', { shiftKey: true, ...more })).toBe(false)
  }
  expect(chart?.config).toHaveProperty('view', view)
  expect(press(svg, 'ArrowRight', { shiftKey: true })).toBe(true)
  expect(chart?.config).not.toHaveProperty('view', view)
})

test('Enter selects the region in focus, but not with Cmd', () => {
  const el = create({ ...regions, select: 'single' })
  const svg = el.querySelector('svg.tc-chart')
  press(svg, 'Home', {})
  expect(press(svg, 'Enter', { metaKey: true })).toBe(false)
  expect(el.querySelector('.tc-region-selected')).toBeNull()
  expect(press(svg, 'Enter', {})).toBe(true)
  expect(el.querySelector('.tc-region-selected')).not.toBeNull()
})
