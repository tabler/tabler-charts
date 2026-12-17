// @vitest-environment happy-dom
import { type Chart, type ChartType, flush, line } from '@tabler/charts'
import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  type App,
  createApp,
  createSSRApp,
  defineComponent,
  h,
  nextTick,
  onMounted,
  reactive,
  ref,
  shallowRef,
} from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  BarChart,
  LineChart,
  PercentageBarChart,
  RadarChart,
  TablerChart,
  useChart,
} from './index.ts'

const data = () => ({
  labels: ['Mon', 'Tue', 'Wed'],
  series: [
    { name: 'Visitors', values: [3, 5, 4] },
    { name: 'Sign-ups', values: [1, 2, 1] },
  ],
})

let app: App | undefined
let host: HTMLElement

function mount(component: Parameters<typeof createApp>[0]): HTMLElement {
  host = document.createElement('div')
  document.body.append(host)
  app = createApp(component)
  app.mount(host)
  return host
}

afterEach(() => {
  app?.unmount()
  app = undefined
  document.body.innerHTML = ''
})

describe('@tabler/charts-vue', () => {
  test('renders the chart on the server, with ids from useId', async () => {
    const html = await renderToString(
      createSSRApp(() => h(LineChart, { data: data(), width: 400, height: 200, locale: 'en-US' })),
    )
    expect(html).toMatch(
      /^<div class="tc-container"><div class="tc-legend".*<svg [^>]*class="tc-chart tc-chart-line[ "]/,
    )
    expect(html).toContain('viewBox="0 0 400 200"')
    const clip = html.match(/clipPath id="([^"]+)"/)?.[1] ?? ''
    expect(clip).toMatch(/^tc-[a-zA-Z0-9]+-clip$/)
  })

  test('renders every chart type, e.g. RadarChart', async () => {
    const html = await renderToString(
      createSSRApp(() => h(RadarChart, { data: data(), width: 400, height: 300, locale: 'en-US' })),
    )
    expect(html).toContain('tc-chart-radar')
    expect(html.match(/tc-radar-spoke/g)).toHaveLength(3)
  })

  test('the server gives a chart the height it has in the browser', async () => {
    const root = () => h(PercentageBarChart, { data: [{ name: 'Paid', value: 62 }], width: 400 })
    expect(await renderToString(createSSRApp(root))).toContain('viewBox="0 0 400 16"')
    expect(mount(root).innerHTML).toContain('viewBox="0 0 400 16"')
  })

  test('hydrates without warnings, reusing the server svg nodes', async () => {
    const root = () => h(LineChart, { data: data(), width: 400, height: 200, locale: 'en-US' })
    host = document.createElement('div')
    host.innerHTML = await renderToString(createSSRApp(root))
    document.body.append(host)
    const svg = host.querySelector('svg')
    const line = host.querySelector('.tc-series-1 .tc-line')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    app = createSSRApp(root)
    app.mount(host)
    flush()
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
    warn.mockRestore()
    error.mockRestore()
    // The very same nodes: hydrated, not re-created, so entrance animations do not run again.
    expect(host.querySelector('svg')).toBe(svg)
    expect(host.querySelector('.tc-series-1 .tc-line')).toBe(line)
    expect(host.querySelectorAll('svg.tc-chart')).toHaveLength(1)
    expect(host.querySelector('.tc-legend')).not.toBeNull()
  })

  test('the server puts a legend beside the chart, and hydration keeps it', async () => {
    const title = ref('One')
    const root = () =>
      h(LineChart, {
        data: data(),
        width: 400,
        legend: { position: 'right' },
        title: title.value,
      })
    host = document.createElement('div')
    host.innerHTML = await renderToString(createSSRApp(root))
    document.body.append(host)
    const container = host.firstElementChild
    const legend = host.querySelector('.tc-legend')
    expect(container?.getAttribute('data-tabler-legend')).toBe('end')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    app = createSSRApp(root)
    app.mount(host)
    title.value = 'Two'
    await nextTick()
    flush()
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
    expect(host.querySelector('.tc-legend')).toBe(legend)
    expect(container?.getAttribute('data-tabler-legend')).toBe('end')
  })

  test('mounted in the browser alone, the chart is built once', () => {
    const counted = { ...line, render: vi.fn(line.render) }
    mount(() => h(TablerChart, { type: counted, data: data(), width: 300, height: 150 }))
    flush()
    expect(counted.render).toHaveBeenCalledOnce()
    expect(host.querySelectorAll('svg.tc-chart .tc-line')).toHaveLength(2)
  })

  test('kebab-case attributes become options; class and style go to the container', () => {
    const chart = ref<{ chart: Chart<object> | null } | null>(null)
    mount(() =>
      h(BarChart, {
        ref: chart,
        data: data(),
        width: 300,
        'aspect-ratio': 3,
        stacked: true,
        class: 'card',
        style: { maxWidth: '300px' },
      }),
    )
    const config = chart.value?.chart?.config as unknown as Record<string, unknown>
    expect(config).toMatchObject({ width: 300, aspectRatio: 3, stacked: true })
    expect(config.class).toBeUndefined()
    const container = host.firstElementChild as HTMLElement
    expect(container.className).toBe('tc-container card')
    expect(container.style.maxWidth).toBe('300px')
    expect(host.querySelector('svg')?.getAttribute('height')).toBe('100')
  })

  test('updates on new data, on data changed in place and on attribute changes', async () => {
    const state = reactive({ data: data(), stacked: false })
    mount(() => h(BarChart, { data: state.data, width: 300, height: 150, stacked: state.stacked }))
    flush()
    expect(host.querySelectorAll('.tc-bar')).toHaveLength(6)
    // In place: the parent's render does not even read the values.
    state.data.series[0]?.values.push(7)
    state.data.labels.push('Thu')
    await nextTick()
    flush()
    expect(host.querySelectorAll('.tc-bar')).toHaveLength(7)
    // A new object.
    state.data = { labels: ['a'], series: [{ name: 'A', values: [1] }] }
    await nextTick()
    flush()
    expect(host.querySelectorAll('.tc-bar')).toHaveLength(1)
    // Another option.
    state.stacked = true
    await nextTick()
    flush()
    expect(host.querySelector('svg')).not.toBeNull()
  })

  test('an attribute that is no longer passed leaves the chart', async () => {
    const exposed = ref<{ chart: Chart<object> | null } | null>(null)
    const stacked = ref(true)
    const fixed = data()
    mount(() =>
      h(BarChart, {
        ref: exposed,
        data: fixed,
        width: 300,
        height: 150,
        ...(stacked.value ? { stacked: true } : {}),
      }),
    )
    const config = () => exposed.value?.chart?.config as { stacked?: boolean } | undefined
    expect(config()?.stacked).toBe(true)
    stacked.value = false
    await nextTick()
    flush()
    expect(config()?.stacked).toBeUndefined()
  })

  test('re-renders with equal props do not update the chart', async () => {
    const exposed = ref<{ chart: Chart<object> | null } | null>(null)
    const tick = ref(0)
    const fixed = data()
    mount(() =>
      h('div', { 'data-tick': tick.value }, [
        h(LineChart, { ref: exposed, data: fixed, width: 300, height: 150 }),
      ]),
    )
    const target = exposed.value?.chart as unknown as { setConfig: () => void }
    const update = vi.spyOn(target, 'setConfig')
    tick.value++
    await nextTick()
    expect(update).not.toHaveBeenCalled()
  })

  test('the render event tells of the first render too', async () => {
    const onRender = vi.fn()
    mount(() => h(LineChart, { data: data(), width: 400, height: 200, onRender }))
    await nextTick()
    expect(onRender.mock.calls).toEqual([[{ size: { width: 400, height: 200 } }]])
  })

  test('a new class alone does not update the chart', async () => {
    const exposed = ref<{ chart: Chart<object> | null } | null>(null)
    const tick = ref(0)
    const fixed = data()
    const legend = { position: 'right' as const }
    mount(() =>
      h(LineChart, {
        ref: exposed,
        data: fixed,
        width: 300,
        height: 150,
        legend,
        class: `tick-${tick.value}`,
      }),
    )
    const target = exposed.value?.chart as unknown as { setConfig: () => void }
    const update = vi.spyOn(target, 'setConfig')
    tick.value++
    await nextTick()
    // Nor does it move a legend beside the chart.
    expect(host.querySelector('.tick-1')?.getAttribute('data-tabler-legend')).toBe('end')
    expect(update).not.toHaveBeenCalled()
  })

  test('an attribute without a value turns its option on, as templates write it', async () => {
    // Compiled by Vue, as users write it: h() would pass a value.
    const draw = async (options: string) => {
      mount({
        components: { BarChart },
        data: () => ({ data: data() }),
        template: `<BarChart id="x" :data="data" :width="300" :height="150" ${options} />`,
      })
      await nextTick()
      const html = host.innerHTML
      app?.unmount()
      return html
    }
    const plain = await draw('')
    const on = await draw(':stacked="true" :value-labels="true"')
    expect(on).not.toBe(plain)
    expect(await draw('stacked value-labels')).toBe(on)
    // Text stays text: no title named "true".
    expect(await draw('title="" description=""')).toBe(plain)
  })

  test('emits chart events', () => {
    const exposed = ref<{ chart: Chart<object> | null } | null>(null)
    const onLegendToggle = vi.fn()
    const onRender = vi.fn()
    mount(() =>
      h(LineChart, {
        ref: exposed,
        data: data(),
        width: 300,
        height: 150,
        onLegendToggle,
        onRender,
      }),
    )
    exposed.value?.chart?.toggleSeries('Visitors')
    expect(onLegendToggle).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Visitors', hidden: true }),
    )
    flush()
    expect(onRender).toHaveBeenCalled()
  })

  test('TablerChart takes the type as a prop and follows its changes', async () => {
    const type = shallowRef<ChartType<object>>(line as ChartType<object>)
    mount(() => h(TablerChart, { type: type.value, data: data(), width: 300, height: 150 }))
    flush()
    expect(host.querySelector('svg')?.getAttribute('class')).toContain('tc-chart-line')
    const { bar } = await import('@tabler/charts')
    type.value = bar as ChartType<object>
    await nextTick()
    flush()
    expect(host.querySelector('svg')?.getAttribute('class')).toContain('tc-chart-bar')
  })

  test('unmounting destroys the chart', () => {
    mount(() => h(LineChart, { data: data(), width: 300, height: 150 }))
    expect(host.querySelector('svg')).not.toBeNull()
    app?.unmount()
    app = undefined
    expect(host.innerHTML).toBe('')
  })

  test('useChart makes one chart per element, there from onMounted on', async () => {
    const which = ref('section')
    const seen: (Chart<object> | null)[] = []
    const onRender = vi.fn()
    let bound: { value: Chart<object> | null } = { value: null }
    const Custom = defineComponent(() => {
      const el = ref<HTMLElement | null>(null)
      bound = useChart(el, { type: line, data: data(), width: 300, height: 150 }) as typeof bound
      onMounted(() => {
        seen.push(bound.value)
        bound.value?.on('render', onRender)
      })
      return () => h(which.value, { ref: el })
    })
    mount(Custom)
    await nextTick()
    expect(seen[0]).not.toBeNull()
    expect(bound.value).toBe(seen[0])
    bound.value?.update({ title: 'New' })
    flush()
    expect(onRender).toHaveBeenCalled()
    // Another element gets a chart of its own.
    which.value = 'article'
    await nextTick()
    expect(bound.value).not.toBe(seen[0])
    expect(host.querySelectorAll('article > svg.tc-chart')).toHaveLength(1)
  })

  test('useChart binds a chart to your own element and follows the config deeply', async () => {
    const values = reactive([1, 2, 3])
    let bound: { value: Chart<object> | null } = { value: null }
    const Custom = defineComponent(() => {
      const el = ref<HTMLElement | null>(null)
      bound = useChart(el, () => ({
        type: line,
        data: { labels: ['a', 'b', 'c', 'd'], series: [{ name: 'A', values }] },
        width: 300,
        height: 150,
        points: 'all' as const,
      })) as { value: Chart<object> | null }
      return () => h('section', { ref: el })
    })
    mount(Custom)
    flush()
    expect(bound.value).not.toBeNull()
    expect(host.querySelectorAll('section > svg .tc-series-list .tc-point')).toHaveLength(3)
    values.push(4)
    await nextTick()
    flush()
    expect(host.querySelectorAll('section > svg .tc-series-list .tc-point')).toHaveLength(4)
  })
})

describe('@select of a map', () => {
  type Select = (selected: string[], code: string) => void
  const listener = (chart: Chart | null | undefined) =>
    (chart?.config as { onSelect?: Select } | undefined)?.onSelect
  const select = (chart: Chart | null | undefined, code: string) => listener(chart)?.([code], code)

  test('reaches the chart, the latest listener without new options', async () => {
    const seen: string[] = []
    const name = ref('first')
    const exposed = shallowRef<{ chart: Chart | null } | null>(null)
    mount(() =>
      h(TablerChart, {
        ref: exposed,
        type: line as ChartType<object>,
        data: data(),
        width: 300,
        height: 150,
        onSelect: ((_, code) => seen.push(`${name.value} ${code}`)) as Select,
      } as never),
    )
    await nextTick()
    select(exposed.value?.chart, 'PL')
    const before = listener(exposed.value?.chart)
    name.value = 'second'
    await nextTick()
    select(exposed.value?.chart, 'DE')
    expect(seen).toEqual(['first PL', 'second DE'])
    expect(listener(exposed.value?.chart)).toBe(before)
  })

  test('several listeners are all called', async () => {
    const [a, b] = [vi.fn(), vi.fn()]
    const exposed = shallowRef<{ chart: Chart | null } | null>(null)
    mount(() =>
      h(TablerChart, {
        ref: exposed,
        type: line as ChartType<object>,
        data: data(),
        onSelect: [a, b],
      } as never),
    )
    await nextTick()
    select(exposed.value?.chart, 'PL')
    expect(a).toHaveBeenCalledWith(['PL'], 'PL')
    expect(b).toHaveBeenCalledWith(['PL'], 'PL')
  })
})
