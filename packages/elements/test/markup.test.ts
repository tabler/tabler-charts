// @vitest-environment happy-dom
/** `<tabler-chart>` and the Bootstrap data API read the same text as the same option. */
import '@tabler/charts/export'
import { afterEach, expect, test, vi } from 'vitest'
import { dispose, init } from '../../bootstrap/src/index.ts'
import type { ChartElement } from '../src/element.ts'
import { defineChartElement } from '../src/index.ts'

defineChartElement()

const data = '[{"name":"A","value":1},{"name":"B","value":2}]'

afterEach(() => {
  for (const el of document.querySelectorAll('[data-tc-chart]')) dispose(el)
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

/** The option as each of them hands it to the chart. */
async function both(attribute: string, option: string, text: string): Promise<unknown[]> {
  const el = document.createElement('tabler-chart') as ChartElement
  el.setAttribute('type', 'donut')
  el.setAttribute(attribute, text)
  el.data = JSON.parse(data)
  const div = document.createElement('div')
  div.dataset.tcChart = 'donut'
  div.dataset.tcData = data
  div.setAttribute(`data-tc-${attribute === 'label' ? 'title' : attribute}`, text)
  document.body.append(el, div)
  const [chart] = await init()
  return [el.chart, chart].map((c) => (c?.config as Record<string, unknown> | undefined)?.[option])
}

test.each([
  ['legend', 'legend', 'left', { position: 'left' }],
  ['legend', 'legend', 'right', { position: 'right' }],
  ['legend', 'legend', 'auto', { position: 'auto' }],
  ['legend', 'legend', 'false', false],
  ['legend', 'legend', '{"position":"left"}', { position: 'left' }],
  ['tooltip', 'tooltip', 'light', { theme: 'light' }],
  ['value-labels', 'valueLabels', 'all', { points: 'all' }],
  ['table', 'table', 'visible', 'visible'],
  ['patterns', 'patterns', 'auto', 'auto'],
  ['download', 'download', 'svg png', ['svg', 'png']],
  ['download', 'download', '{"formats":["svg"]}', { formats: ['svg'] }],
  ['height', 'height', '200', 200],
  ['aspect-ratio', 'aspectRatio', '3', 3],
  ['label', 'title', '2024', '2024'],
])('%s as %s: "%s"', async (attribute, option, text, value) => {
  expect(await both(attribute, option, text)).toEqual([value, value])
})

test('text that means nothing is left out, with a warning that names the attribute', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect(await both('legend', 'legend', 'lewo')).toEqual([undefined, undefined])
  expect(warn.mock.calls.map(([message]) => String(message).split('. ')[0])).toEqual([
    '<tabler-chart>: ignored legend="lewo"',
    '@tabler/charts-bootstrap: ignored data-tc-legend="lewo"',
  ])
})
