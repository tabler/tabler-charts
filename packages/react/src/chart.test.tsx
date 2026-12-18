// @vitest-environment happy-dom
import {
  type BarOptions,
  type Chart,
  flush,
  type LineOptions,
  line,
  type MapOptions,
} from '@tabler/charts'
import { act, createRef, useState } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import {
  BarChart,
  LineChart,
  MapChart,
  PercentageBarChart,
  RadarChart,
  TablerChart,
  useChart,
} from './index.ts'

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

const data = {
  labels: ['Mon', 'Tue', 'Wed'],
  series: [
    { name: 'Visitors', values: [3, 5, 4] },
    { name: 'Sign-ups', values: [1, 2, 1] },
  ],
}

let root: Root | undefined
let host: HTMLElement

function mount(node: React.ReactNode): HTMLElement {
  host = document.createElement('div')
  document.body.append(host)
  act(() => {
    root = createRoot(host)
    root.render(node)
  })
  return host
}

afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

describe('@tabler/charts-react', () => {
  test('renders the chart on the server, with ids from useId', () => {
    const html = renderToString(<LineChart data={data} width={400} height={200} locale="en-US" />)
    expect(html).toMatch(
      /^<div class="tc-container"><div class="tc-legend".*<svg [^>]*class="tc-chart tc-chart-line[ "]/,
    )
    expect(html).toContain('viewBox="0 0 400 200"')
    // React ids contain colons or other marks; the chart ids stay plain.
    const clip = html.match(/clipPath id="([^"]+)"/)?.[1] ?? ''
    expect(clip).toMatch(/^tc-[a-zA-Z0-9]+-clip$/)
  })

  test('renders every chart type, e.g. RadarChart', () => {
    const html = renderToString(<RadarChart data={data} width={400} height={300} locale="en-US" />)
    expect(html).toContain('tc-chart-radar')
    expect(html.match(/tc-radar-spoke/g)).toHaveLength(3)
  })

  test('the server gives a chart the height it has in the browser', () => {
    const chart = <PercentageBarChart data={[{ name: 'Paid', value: 62 }]} width={400} />
    expect(renderToString(chart)).toContain('viewBox="0 0 400 16"')
    expect(mount(chart).innerHTML).toContain('viewBox="0 0 400 16"')
  })

  test('onRender tells of the first render too', async () => {
    const onRender = vi.fn()
    mount(<LineChart data={data} width={400} height={200} onRender={onRender} />)
    await Promise.resolve()
    expect(onRender.mock.calls).toEqual([[{ size: { width: 400, height: 200 } }]])
  })

  test('hydrates without warnings, reusing the server svg nodes', () => {
    const tree = <LineChart data={data} width={400} height={200} locale="en-US" />
    host = document.createElement('div')
    host.innerHTML = renderToString(tree)
    document.body.append(host)
    const svg = host.querySelector('svg')
    const line = host.querySelector('.tc-series-1 .tc-line')
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    act(() => {
      root = hydrateRoot(host, tree)
    })
    flush()
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
    // The very same nodes: hydrated, not re-created, so entrance animations do not run again.
    expect(host.querySelector('svg')).toBe(svg)
    expect(host.querySelector('.tc-series-1 .tc-line')).toBe(line)
    expect(host.querySelectorAll('svg.tc-chart')).toHaveLength(1)
    expect(host.querySelector('.tc-legend')).not.toBeNull()
  })

  test('the server puts a legend beside the chart, and hydration keeps it', () => {
    const tree = (title: string) => (
      <LineChart data={data} width={400} legend={{ position: 'right' }} title={title} />
    )
    host = document.createElement('div')
    host.innerHTML = renderToString(tree('One'))
    document.body.append(host)
    const container = host.firstElementChild
    const legend = host.querySelector('.tc-legend')
    expect(container?.getAttribute('data-tabler-legend')).toBe('end')
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    act(() => {
      root = hydrateRoot(host, tree('One'))
    })
    act(() => root?.render(tree('Two')))
    flush()
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
    expect(host.querySelector('.tc-legend')).toBe(legend)
    expect(container?.getAttribute('data-tabler-legend')).toBe('end')
  })

  test('mounted in the browser alone, the chart is built once', () => {
    const counted = { ...line, render: vi.fn(line.render) }
    const el = mount(<TablerChart type={counted} data={data} width={300} height={150} />)
    flush()
    expect(counted.render).toHaveBeenCalledOnce()
    expect(el.querySelectorAll('svg.tc-chart .tc-line')).toHaveLength(2)
  })

  test('exposes the Chart through the ref and updates it when props change', () => {
    const ref = createRef<Chart<BarOptions> | null>()
    let setValues: (values: number[]) => void = () => {}
    function App() {
      const [values, set] = useState([1, 2, 3])
      setValues = set
      return (
        <BarChart
          ref={ref}
          data={{ labels: values.map(String), series: [{ name: 'A', values }] }}
          width={300}
          height={150}
        />
      )
    }
    const el = mount(<App />)
    flush()
    expect(ref.current?.config.type).toBeDefined()
    expect(el.querySelectorAll('.tc-bar')).toHaveLength(3)
    const chart = ref.current
    act(() => setValues([4, 5]))
    flush()
    expect(ref.current).toBe(chart)
    expect(el.querySelectorAll('.tc-bar')).toHaveLength(2)
  })

  test('a prop that is no longer passed leaves the chart', () => {
    const ref = createRef<Chart<BarOptions> | null>()
    let setStacked: (stacked: boolean) => void = () => {}
    function App() {
      const [stacked, set] = useState(true)
      setStacked = set
      return (
        <BarChart ref={ref} data={data} width={300} height={150} {...(stacked && { stacked })} />
      )
    }
    mount(<App />)
    expect(ref.current?.config.stacked).toBe(true)
    act(() => setStacked(false))
    flush()
    expect(ref.current?.config.stacked).toBeUndefined()
  })

  test('re-renders with equal props do not update the chart', () => {
    const ref = createRef<Chart<LineOptions> | null>()
    let bump: () => void = () => {}
    function App() {
      const [, set] = useState(0)
      bump = () => set((n) => n + 1)
      return <LineChart ref={ref} data={data} width={300} height={150} />
    }
    mount(<App />)
    const update = vi.spyOn(ref.current as Chart<LineOptions>, 'setConfig')
    act(() => bump())
    expect(update).not.toHaveBeenCalled()
  })

  test('a selection stays when its handler renders the page again', () => {
    const square = (x: number) => ({ name: `R${x}`, path: `M${x} 0h10v10h-10z` })
    const shapes = { width: 20, height: 10, regions: { A: square(0), B: square(10) } }
    const values = { A: 1, B: 2 }
    let codes: string[] = []
    function App() {
      const [selected, set] = useState<string[]>([])
      codes = selected
      // (A new function on every render.)
      return (
        <MapChart
          map={shapes}
          data={values}
          width={300}
          select="multiple"
          onSelect={({ selected }) => set(selected)}
        />
      )
    }
    const el = mount(<App />)
    for (const key of ['Home', 'Enter', 'ArrowRight', 'Enter']) {
      act(() => {
        el.querySelector('svg')?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      })
      flush()
    }
    expect([...codes].sort()).toEqual(['A', 'B'])
    expect(el.querySelectorAll('.tc-region-selected')).toHaveLength(2)
  })

  test('onSelect is the select event: a new one alone does not draw the map again', () => {
    const square = { name: 'A', path: 'M0 0h10v10h-10z' }
    const shapes = { width: 10, height: 10, regions: { A: square } }
    const values = { A: 1 }
    const seen: string[] = []
    const ref = createRef<Chart<MapOptions> | null>()
    const node = (name: string) => (
      <MapChart
        ref={ref}
        map={shapes}
        data={values}
        width={300}
        select="single"
        onSelect={({ code }) => seen.push(`${name} ${code}`)}
      />
    )
    const el = mount(node('first'))
    const update = vi.spyOn(ref.current as Chart<MapOptions>, 'setConfig')
    act(() => root?.render(node('second')))
    expect(update).not.toHaveBeenCalled()
    for (const key of ['Home', 'Enter']) {
      el.querySelector('svg')?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    }
    expect(seen).toEqual(['second A'])
  })

  test('calls event props, always the latest ones', () => {
    const ref = createRef<Chart<LineOptions> | null>()
    const first = vi.fn()
    const second = vi.fn()
    const el = mount(
      <LineChart ref={ref} data={data} width={300} height={150} onLegendToggle={first} />,
    )
    act(() =>
      root?.render(
        <LineChart ref={ref} data={data} width={300} height={150} onLegendToggle={second} />,
      ),
    )
    ref.current?.toggleSeries('Visitors')
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledWith(expect.objectContaining({ name: 'Visitors', hidden: true }))
    expect(el).toBeTruthy()
  })

  test('the type prop of TablerChart can change', () => {
    const el = mount(<TablerChart type={line} data={data} width={300} height={150} />)
    flush()
    expect(el.querySelector('svg')?.getAttribute('class')).toContain('tc-chart-line')
    act(() => root?.render(<BarChart data={data} width={300} height={150} />))
    flush()
    expect(el.querySelector('svg')?.getAttribute('class')).toContain('tc-chart-bar')
  })

  test('unmounting destroys the chart', () => {
    const ref = createRef<Chart<LineOptions> | null>()
    const el = mount(<LineChart ref={ref} data={data} width={300} height={150} className="card" />)
    expect(el.firstElementChild?.getAttribute('class')).toBe('tc-container card')
    act(() => root?.unmount())
    root = undefined
    expect(el.innerHTML).toBe('')
    expect(ref.current).toBeNull()
  })

  test('a new className alone leaves a legend beside the chart in its place', () => {
    const legend = { position: 'right' as const }
    const chart = (className: string) => (
      <LineChart data={data} legend={legend} width={300} className={className} />
    )
    const el = mount(chart('card'))
    act(() => root?.render(chart('card active')))
    const box = el.firstElementChild
    expect(box?.getAttribute('class')).toBe('tc-container card active')
    expect(box?.getAttribute('data-tabler-legend')).toBe('end')
  })

  test('useChart binds a chart to your own element', () => {
    let chart: Chart<object> | null = null
    function Custom() {
      const bound = useChart({ type: line, data, width: 300, height: 150 })
      chart = bound.chart as Chart<object> | null
      return <section ref={bound.ref} />
    }
    const el = mount(<Custom />)
    flush()
    expect(chart).not.toBeNull()
    expect(el.querySelector('section > svg.tc-chart-line')).not.toBeNull()
  })
})
