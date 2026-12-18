// @vitest-environment happy-dom
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { flush, line } from '@tabler/charts'
// The download attribute saves through the export entry.
import '@tabler/charts/export'
import { afterEach, describe, expect, test } from 'vitest'
import { defineChartElement as defineCore } from './core.ts'
import type { ChartElement } from './element.ts'
import { defineChartElement } from './index.ts'
import { shadow, shadowStyles } from './shadow.ts'

defineChartElement()
defineChartElement({ tag: 'shadow-chart', shadow })

const data = { labels: ['Mon', 'Tue', 'Wed'], series: [{ name: 'Visitors', values: [3, 5, 4] }] }

/** Let observers and scheduled renders run. */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0))
  flush()
}

/** Insert markup; inline data arrives like with a framework, after the element connected. */
async function mount(html: string): Promise<ChartElement> {
  document.body.innerHTML = html
  const el = document.body.firstElementChild as ChartElement
  await settle()
  return el
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('<tabler-chart>', () => {
  test('renders the inline JSON data with the type from the attribute', async () => {
    const el = await mount(
      `<tabler-chart type="line" width="400" height="200" label="Visitors"><script type="application/json">${JSON.stringify(data)}</script></tabler-chart>`,
    )
    const svg = el.querySelector(':scope > svg.tc-chart')
    expect(svg?.getAttribute('class')).toContain('tc-chart-line')
    expect(svg?.getAttribute('aria-label')).toBe('Visitors')
    expect(svg?.getAttribute('width')).toBe('400')
    expect(el.querySelectorAll('.tc-line')).toHaveLength(1)
    // The data script stays, the default Chart's plugins (the data table) are there.
    expect(el.querySelector('script[type="application/json"]')).not.toBeNull()
    expect(el.querySelector('.tc-table')).not.toBeNull()
    expect(el.chart?.config.type).toBe(line)
  })

  test('knows every built-in type, e.g. radar', async () => {
    const el = await mount(
      `<tabler-chart type="radar" width="400" height="300"><script type="application/json">${JSON.stringify(data)}</script></tabler-chart>`,
    )
    expect(el.querySelector(':scope > svg.tc-chart-radar')).not.toBeNull()
    expect(el.querySelectorAll('.tc-radar-spoke').length).toBeGreaterThan(0)
  })

  test('the data property wins over the script and updates the chart', async () => {
    const el = await mount(
      `<tabler-chart type="bar" width="400" height="200"><script type="application/json">${JSON.stringify(data)}</script></tabler-chart>`,
    )
    expect(el.querySelectorAll('.tc-bar')).toHaveLength(3)
    const chart = el.chart
    el.data = { labels: ['a', 'b'], series: [{ name: 'X', values: [1, 2] }] }
    flush()
    expect(el.chart).toBe(chart)
    expect(el.querySelectorAll('.tc-bar')).toHaveLength(2)
  })

  test('removing an attribute or an option takes it out of the chart', async () => {
    const el = await mount(
      `<tabler-chart type="bar" width="400" height="200" label="Sales" legend="false" tooltip="light"></tabler-chart>`,
    )
    el.options = { stacked: true }
    el.data = data
    flush()
    expect(el.chart?.config).toMatchObject({
      title: 'Sales',
      legend: false,
      tooltip: { theme: 'light' },
      stacked: true,
    })
    el.removeAttribute('label')
    el.removeAttribute('legend')
    el.removeAttribute('tooltip')
    el.options = {}
    flush()
    expect(el.chart?.config.title).toBeUndefined()
    expect(el.chart?.config.legend).toBeUndefined()
    expect(el.chart?.config.tooltip).toBeUndefined()
    expect(el.chart?.config).not.toHaveProperty('stacked')
  })

  test('maps attributes and the options JSON into the config', async () => {
    const el = await mount(
      `<tabler-chart type="bar" width="400" aspect-ratio="4" legend="bottom" tooltip="false" animate="false" table="visible" patterns value-labels="all" shapes sync="board" download="svg png" locale="de-DE" options='{"stacked":true,"radius":0}'></tabler-chart>`,
    )
    el.data = {
      labels: ['a'],
      series: [
        { name: 'A', values: [1] },
        { name: 'B', values: [2] },
      ],
    }
    flush()
    const config = el.chart?.config as unknown as Record<string, unknown>
    expect(config).toMatchObject({
      width: 400,
      aspectRatio: 4,
      legend: { position: 'bottom' },
      tooltip: false,
      animate: false,
      table: 'visible',
      patterns: true,
      valueLabels: { points: 'all' },
      sync: 'board',
      shapes: true,
      download: ['svg', 'png'],
      locale: 'de-DE',
      stacked: true,
      radius: 0,
    })
    expect(el.querySelector('svg')?.getAttribute('height')).toBe('100')
    expect(
      Array.from(el.querySelectorAll('.tc-download-item'), (item) => item.textContent),
    ).toEqual(['SVG', 'PNG'])
    el.setAttribute('download', '')
    flush()
    expect(el.chart?.config.download).toBe(true)
    el.setAttribute('download', 'false')
    flush()
    expect(el.chart?.config.download).toBe(false)
    expect(el.querySelector('.tc-download')).toBeNull()
    expect(el.querySelector('.tc-legend')?.getAttribute('data-position')).toBe('bottom')
    // The options property merges over the attribute.
    el.options = { stacked: false }
    flush()
    expect(el.chart?.config).toMatchObject({ stacked: false })
  })

  test('changing the type keeps the chart, removing it clears it', async () => {
    const el = await mount(`<tabler-chart type="line" width="300" height="150"></tabler-chart>`)
    expect(el.chart).toBeUndefined()
    el.data = data
    const first = el.chart
    el.setAttribute('type', 'area')
    flush()
    expect(el.chart).toBe(first)
    expect(el.querySelector('svg')?.getAttribute('class')).toContain('tc-chart-area')
    el.removeAttribute('type')
    expect(el.chart).toBeUndefined()
    expect(el.querySelector('svg')).toBeNull()
  })

  test('forwards chart events as tc-* DOM events', async () => {
    const el = await mount(`<tabler-chart type="line" width="300" height="150"></tabler-chart>`)
    const seen: string[] = []
    for (const name of ['tc-render', 'tc-legend-toggle', 'tc-hover', 'tc-select']) {
      document.body.addEventListener(name, (event) => seen.push(event.type))
    }
    el.data = {
      labels: ['a', 'b'],
      series: [
        { name: 'A', values: [1, 2] },
        { name: 'B', values: [2, 1] },
      ],
    }
    // The first render is told once the chart exists.
    await Promise.resolve()
    el.chart?.toggleSeries('A')
    el.chart?.highlightIndex(0)
    // (A map sends it when a region is selected.)
    el.chart?.emit('select', { selected: ['PL'], code: 'PL' })
    expect(seen).toEqual(['tc-render', 'tc-legend-toggle', 'tc-hover', 'tc-select'])
  })

  test('takes every option all charts share as an attribute, but those of HTML', async () => {
    const el = await mount(
      `<tabler-chart type="line" font-size="20" active-points="false" crosshair='{"value":true}' label="A" title="B" id="c" class="d"></tabler-chart>`,
    )
    el.data = data
    expect(el.chart?.config).toMatchObject({
      fontSize: 20,
      activePoints: false,
      crosshair: { value: true },
      title: 'A',
    })
    expect(el.chart?.config.id).not.toBe('c')
    expect(el.chart?.config.class).toBeUndefined()
    el.setAttribute('font-size', '14')
    expect(el.chart?.config.fontSize).toBe(14)
  })

  test('the README lists every attribute', () => {
    const readme = readFileSync(join(process.cwd(), 'packages/elements/README.md'), 'utf8')
    const { observedAttributes } = customElements.get('tabler-chart') as unknown as {
      observedAttributes: string[]
    }
    const rows = readme.split('\n').filter((row) => row.startsWith('| `'))
    const named = rows.map((row) => row.split('|')[1]).join()
    expect(observedAttributes.filter((name) => !named.includes(`\`${name}\``))).toEqual([])
  })

  test('a type brings its own controls, and takes them away', async () => {
    const square = {
      width: 100,
      height: 50,
      projection: { type: 'miller', scale: 16, translate: [50, 25] },
      regions: { A: { name: 'Aland', path: 'M10 10h20v20h-20z' } },
    }
    const el = await mount(`<tabler-chart type="line" width="300" height="150"></tabler-chart>`)
    el.data = data
    el.setAttribute('type', 'map')
    el.options = { map: square, zoom: true }
    flush()
    expect(el.querySelectorAll('.tc-map-zoom')).toHaveLength(1)
    el.options = {}
    el.setAttribute('type', 'line')
    flush()
    expect(el.querySelector('.tc-map-zoom')).toBeNull()
  })

  test('re-reads inline data when a framework changes the script', async () => {
    const el = await mount(
      `<tabler-chart type="bar" width="300" height="150"><script type="application/json">${JSON.stringify(data)}</script></tabler-chart>`,
    )
    const script = el.querySelector('script') as HTMLScriptElement
    script.textContent = JSON.stringify({ labels: ['x'], series: [{ name: 'X', values: [1] }] })
    await settle()
    expect(el.querySelectorAll('.tc-bar')).toHaveLength(1)
  })

  test('disconnecting destroys the chart, reconnecting builds it again', async () => {
    const el = await mount(`<tabler-chart type="line" width="300" height="150"></tabler-chart>`)
    el.data = data
    el.remove()
    expect(el.chart).toBeUndefined()
    expect(el.querySelector('svg')).toBeNull()
    document.body.append(el)
    flush()
    expect(el.querySelector('svg.tc-chart')).not.toBeNull()
  })

  test('reports unknown types and invalid JSON clearly', () => {
    const el = document.createElement('tabler-chart') as ChartElement
    el.setAttribute('type', 'nope')
    expect(() => {
      el.data = data
      document.body.append(el)
    }).toThrow(/unknown type "nope"\. Known types: line, area/)
    const bad = document.createElement('tabler-chart') as ChartElement
    bad.setAttribute('type', 'line')
    bad.setAttribute('options', '{oops')
    bad.data = data
    expect(() => document.body.append(bad)).toThrow(/invalid JSON in the options attribute/)
  })

  test('gives the element a block box once, with zero specificity', () => {
    // A constructable stylesheet, which a strict CSP allows.
    const rules = document.adoptedStyleSheets.flatMap((sheet) =>
      Array.from(sheet.cssRules, (rule) => rule.cssText.replace(/\s/g, '')),
    )
    expect(rules.filter((rule) => rule.startsWith(':where(tabler-chart:not('))).toHaveLength(1)
  })

  test('the core entry registers only the given types, under its own tag', () => {
    defineCore({ tag: 'lean-chart', types: { line } })
    document.body.innerHTML = '<lean-chart type="line" width="300" height="150"></lean-chart>'
    const el = document.body.firstElementChild as ChartElement
    el.data = data
    flush()
    expect(el.querySelector('.tc-line')).not.toBeNull()
    // The bare Chart has no plugins: no data table unless asked for.
    expect(el.querySelector('.tc-table')).toBeNull()
    const bar = document.createElement('lean-chart') as ChartElement
    bar.setAttribute('type', 'bar')
    bar.data = data
    expect(() => document.body.append(bar)).toThrow(/Known types: line\./)
  })

  describe('shadow mode', () => {
    test('renders into a shadow root that adopts the chart styles', async () => {
      const el = await mount(
        `<shadow-chart type="line" width="300" height="150" legend="bottom"><script type="application/json">${JSON.stringify(
          {
            labels: ['a', 'b'],
            series: [
              { name: 'A', values: [1, 2] },
              { name: 'B', values: [2, 1] },
            ],
          },
        )}</script></shadow-chart>`,
      )
      const root = el.shadowRoot as ShadowRoot
      expect(root).not.toBeNull()
      // Light DOM keeps only the data; the chart lives in the shadow root.
      expect(el.querySelector('svg')).toBeNull()
      const container = [...root.children].find((c) => c.classList.contains('tc-root')) as Element
      expect(container.getAttribute('part')).toBe('root')
      expect(container.querySelector(':scope > svg.tc-chart')).not.toBeNull()
      const sheets = root.adoptedStyleSheets?.length ?? 0
      expect(sheets + root.querySelectorAll('style').length).toBe(1)
      // No page-level display rule: the shadow styles set :host.
      expect(document.getElementById('tc-element-shadow-chart')).toBeNull()
      await settle()
      expect(container.querySelector('svg')?.getAttribute('part')).toBe('chart')
      expect(container.querySelector('.tc-legend')?.getAttribute('part')).toBe('legend')
    })

    test('names the parts in a shadow root that came with the page', async () => {
      const host = document.createElement('shadow-chart') as ChartElement
      const root = host.attachShadow({ mode: 'open' })
      root.innerHTML = '<div class="tc-root"></div>'
      host.setAttribute('type', 'line')
      host.setAttribute('width', '300')
      host.options = {
        data: {
          labels: ['a'],
          series: [
            { name: 'A', values: [1] },
            { name: 'B', values: [2] },
          ],
        },
      } as never
      document.body.append(host)
      await settle()
      const parts = [...root.querySelectorAll('[part]')].map((el) => el.getAttribute('part'))
      expect(parts).toEqual(expect.arrayContaining(['root', 'chart', 'legend']))
    })

    test('reuses its shadow root and container when the type changes', async () => {
      const el = await mount('<shadow-chart type="line" width="300" height="150"></shadow-chart>')
      el.data = data
      const root = el.shadowRoot
      el.setAttribute('type', 'bar')
      flush()
      expect(el.shadowRoot).toBe(root)
      expect(root?.querySelectorAll('.tc-root')).toHaveLength(1)
      expect(root?.querySelectorAll('svg.tc-chart-bar')).toHaveLength(1)
    })

    test('follows a themed ancestor, unless it sets its own theme', async () => {
      const data = JSON.stringify({ labels: ['a'], series: [{ name: 'A', values: [1] }] })
      document.body.innerHTML = `<div data-theme="dark"><section><shadow-chart type="line" width="200" height="100"><script type="application/json">${data}</script></shadow-chart></section></div>`
      await settle()
      const el = document.querySelector('shadow-chart') as ChartElement
      const ancestor = document.querySelector('[data-theme]') as HTMLElement
      expect(el.getAttribute('data-tc-theme')).toBe('dark')
      ancestor.dataset.theme = 'light'
      await settle()
      expect(el.getAttribute('data-tc-theme')).toBe('light')
      ancestor.removeAttribute('data-theme')
      await settle()
      expect(el.hasAttribute('data-tc-theme')).toBe(false)
      // Its own data-theme wins, so it does not mirror the ancestor's.
      ancestor.dataset.theme = 'dark'
      el.dataset.theme = 'light'
      await settle()
      expect(el.hasAttribute('data-tc-theme')).toBe(false)
    })

    test('the shadow stylesheet puts the tokens on :host', () => {
      expect(shadowStyles.startsWith(':host{display:block}')).toBe(true)
      for (const selector of [
        ':host,:host([data-theme=light]),:host([data-tc-theme=light]){--tc-color-1:',
        ':host(:not([data-theme=light]):not([data-tc-theme=light])){--tc-color-1:',
        ':host([data-theme=dark]),:host([data-tc-theme=dark]){--tc-color-1:',
      ]) {
        expect(shadowStyles).toContain(selector)
      }
      expect(shadowStyles).not.toContain(':root')
      // Ancestors' themes come through data-tc-theme, in every browser.
      expect(shadowStyles).not.toContain(':host-context')
    })
  })
})
