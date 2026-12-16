// @vitest-environment happy-dom
import { afterEach, describe, expect, test } from 'vitest'
import type { ChartConfig } from '../chart.ts'
import { Chart } from '../chart-default.ts'
import { bar } from '../charts/bar.ts'
import { line } from '../charts/line.ts'
import '../zoom.ts'
import { flush } from '../scheduler.ts'

const charts: Chart<object>[] = []
afterEach(() => {
  for (const chart of charts.splice(0)) chart.destroy()
  document.body.innerHTML = ''
})

function make(options: Record<string, unknown>, labels = ['Mon', 'Tue', 'Wed', 'Thu']) {
  const el = document.createElement('div')
  document.body.append(el)
  const chart = new Chart(el, {
    type: line,
    width: 400,
    height: 200,
    locale: 'en-US',
    data: { labels, series: [{ name: 'A', values: labels.map((_, i) => i + 1) }] },
    ...options,
  } as ChartConfig<object>)
  charts.push(chart)
  flush()
  return chart
}

/** Hover a chart as the pointer does, over its category `index`. */
function hover(chart: Chart<object>, index: number) {
  const hit = chart.interaction?.hitIndex(index)
  chart.highlightAt(hit?.x ?? 0, (hit?.area.y ?? 0) + 10)
  flush()
}

describe('sync', () => {
  test('the pointer over one chart highlights the same category in the others', () => {
    const a = make({ sync: 'board' })
    const b = make({ sync: 'board', type: bar })
    const c = make({ sync: 'other' })
    hover(a, 2)
    expect(a.active?.label).toBe('Wed')
    expect(b.active?.label).toBe('Wed')
    expect(b.highlightSource).toBe('index')
    expect(c.active).toBeNull()
    // The synced chart shows its tooltip too.
    expect(b.element.querySelector('.tc-tooltip[data-visible]')).not.toBeNull()
    a.clearHighlight()
    flush()
    expect(b.active).toBeNull()
  })

  test('categories are matched by label, and a chart without the label clears', () => {
    const a = make({ sync: 'g' })
    const b = make({ sync: 'g' }, ['Tue', 'Wed', 'Fri'])
    hover(a, 2)
    expect(b.active?.label).toBe('Wed')
    expect(b.active?.index).toBe(1)
    hover(a, 0)
    expect(b.active).toBeNull()
  })

  test('keyboard highlights stay in their chart', () => {
    const a = make({ sync: 'k' })
    const b = make({ sync: 'k' })
    a.highlightIndex(1)
    flush()
    expect(b.active).toBeNull()
  })

  test('a chart that gets the category later shows it then, and gives nothing back', () => {
    const a = make({ sync: 'z' })
    const b = make({ sync: 'z', view: { start: 0, end: 1 } })
    hover(a, 2)
    expect(b.active).toBeNull()
    b.update({ view: { start: 1, end: 3 } } as never)
    flush()
    expect(b.active?.label).toBe('Wed')
    // Out of view again, the chart under the pointer keeps its own.
    b.update({ view: { start: 0, end: 1 } } as never)
    flush()
    expect(b.active).toBeNull()
    expect(a.active?.label).toBe('Wed')
  })

  test('only the chart that leads clears the others', () => {
    const a = make({ sync: 'l' })
    const b = make({ sync: 'l' })
    const c = make({ sync: 'l' })
    hover(a, 1)
    c.highlightIndex(0)
    c.clearHighlight()
    flush()
    expect([a, b].map((chart) => chart.active?.label)).toEqual(['Tue', 'Tue'])
    // Another chart leads from here.
    hover(b, 3)
    expect([a, c].map((chart) => chart.active?.label)).toEqual(['Thu', 'Thu'])
    a.clearHighlight()
    expect(b.active?.label).toBe('Thu')
    b.clearHighlight()
    expect(c.active).toBeNull()
  })

  test('the others clear when the chart that leads goes away, or is walked by key', () => {
    const b = make({ sync: 'x' })
    for (const end of [
      (chart: Chart<object>) => chart.destroy(),
      (chart: Chart<object>) => chart.update({ sync: undefined } as never),
      (chart: Chart<object>) => chart.highlightIndex(0),
    ]) {
      const a = make({ sync: 'x' })
      hover(a, 2)
      expect(b.active?.label).toBe('Wed')
      end(a)
      flush()
      expect(b.active).toBeNull()
    }
  })

  test('a chart destroyed before it joined its new group leaves that group alone', () => {
    const lone = make({ sync: 'old' })
    const a = make({ sync: 'new' })
    // The config says 'new', but the chart is still in 'old' until it renders.
    lone.update({ sync: 'new' } as never)
    lone.destroy()
    const b = make({ sync: 'new' })
    hover(a, 1)
    expect(b.active?.label).toBe('Tue')
  })

  test('a chart leaves its group when it is destroyed or its sync changes', () => {
    const a = make({ sync: 'd' })
    const b = make({ sync: 'd' })
    b.update({ sync: 'elsewhere' } as never)
    flush()
    hover(a, 1)
    expect(b.active).toBeNull()
    b.update({ sync: 'd' } as never)
    flush()
    hover(a, 3)
    expect(b.active?.label).toBe('Thu')
    b.destroy()
    expect(() => hover(a, 0)).not.toThrow()
  })
})
