// @vitest-environment happy-dom
/**
 * The CDN build as a page would load it: a classic script, run once, with
 * no bundler. Runs after `pnpm build`.
 */
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

// (import.meta.url is not a file: URL under happy-dom; tests run from the repo root.)
const code = readFileSync(
  join(process.cwd(), 'packages/bootstrap/dist/tabler-charts-bootstrap.min.js'),
  'utf8',
)

describe('Bootstrap CDN build', () => {
  test('injects the styles with the mapping and initializes [data-tc-chart]', async () => {
    document.body.innerHTML = `<div id="x" data-tc-chart="bar" data-tc-width="300" data-tc-data='${JSON.stringify(
      { labels: ['a', 'b'], series: [{ name: 'A', values: [1, 2] }] },
    )}'></div>`
    // The page is parsed already (a script with `defer`, or one added later).
    expect(document.readyState).not.toBe('loading')
    const page = globalThis as { TablerCharts?: { getChart(element: unknown): unknown } }
    const ready: unknown[] = []
    document.addEventListener('tc-render', (event) => {
      ready.push(page.TablerCharts?.getChart(event.target))
    })
    // A classic script: top-level `var TablerCharts` becomes a global once it has run.
    const run = new Function(`${code}\nreturn (globalThis.TablerCharts = TablerCharts)`)
    const TablerCharts = run() as Record<string, unknown>
    // Charts are created after the script has run, so the first tc-render finds the global.
    expect(ready).toHaveLength(0)
    await Promise.resolve()
    expect(ready).toHaveLength(1)
    expect(ready[0]).toBeInstanceOf(TablerCharts.Chart as new () => object)
    const style = document.getElementById('tc-styles')
    expect(style?.textContent).toContain('.tc-chart')
    expect(style?.textContent).toContain('--tc-color-1:var(--bs-primary')
    expect(document.head.firstElementChild).toBe(style)
    for (const name of ['Chart', 'init', 'observe', 'getChart', 'line']) {
      expect(TablerCharts[name], name).toBeDefined()
    }
    ;(TablerCharts.flush as () => void)()
    expect(document.querySelectorAll('#x .tc-bar')).toHaveLength(2)
  })
})
