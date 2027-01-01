import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, chartToString, renderChart } from '../chart.ts'
import { findByClass, gridLineOffset, highlightOf } from '../test-utils.ts'
import '../line.ts'
import { type BarOptions, bar } from './bar.ts'

const size = { width: 400, height: 200 }

const base: ChartConfig<BarOptions> = {
  type: bar,
  id: 'b',
  locale: 'en-US',
  data: {
    labels: ['Q1', 'Q2', 'Q3', 'Q4'],
    series: [
      { name: '2025', values: [30, 45, null, 60] },
      { name: '2026', values: [35, 50, 40, 70] },
    ],
  },
}

const render = (config: Partial<ChartConfig<BarOptions>> = {}) =>
  buildChart({ ...base, ...config }, size, 'b')

interface Bounds {
  left: number
  right: number
  top: number
  bottom: number
}

/** Bounding box of a bar path built by barPath() (M, L, V, H and A commands). */
function bounds(d: unknown): Bounds {
  const xs: number[] = []
  const ys: number[] = []
  for (const [, cmd, args] of String(d).matchAll(/([MLVHA])([^MLVHAZ]*)/g)) {
    const n = (args ?? '').split(',').map(Number)
    if (cmd === 'V') {
      ys.push(n[0] ?? 0)
    } else if (cmd === 'H') {
      xs.push(n[0] ?? 0)
    } else {
      // M x,y, L x,y  or  A rx,ry,rotation,large,sweep,x,y
      const offset = cmd === 'A' ? 5 : 0
      xs.push(n[offset] ?? 0)
      ys.push(n[offset + 1] ?? 0)
    }
  }
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  }
}

const barsOf = (node: ReturnType<typeof render>, key?: string) =>
  findByClass(node, 'tc-bar').filter((b) => key === undefined || b.key === key)

describe('bar', () => {
  test('renders one keyed bar per non-null value', () => {
    const [first, second] = findByClass(render(), 'tc-series')
    expect([first?.key, second?.key]).toEqual(['2025', '2026'])
    expect(first && findByClass(first, 'tc-bar').map((b) => b.key)).toEqual(['Q1', 'Q2', 'Q4'])
    expect(second && findByClass(second, 'tc-bar')).toHaveLength(4)
    expect(render().attrs.class).toBe('tc-chart tc-chart-bar')
  })

  test('always includes zero and grows bars from it', () => {
    const zero = gridLineOffset(findByClass(render(), 'tc-grid-line-zero')[0])
    for (const b of barsOf(render())) expect(bounds(b.attrs.d).bottom).toBe(zero)
  })

  test('places series side by side with a gap, centered in the band', () => {
    const [a, b] = barsOf(render(), 'Q1').map((bar) => bounds(bar.attrs.d))
    if (!a || !b) throw new Error('expected two bars')
    expect(a.right - a.left).toBeLessThanOrEqual(24)
    expect(b.left - a.right).toBeCloseTo(2)
  })

  test('caps bar width and honours custom sizing', () => {
    const [a, b] = barsOf(render({ maxBarWidth: 10, gap: 6 }), 'Q2').map((bar) =>
      bounds(bar.attrs.d),
    )
    if (!a || !b) throw new Error('expected two bars')
    expect(a.right - a.left).toBeCloseTo(10)
    expect(b.left - a.right).toBeCloseTo(6)
  })

  test('groupPadding widens the space between categories', () => {
    // Narrow bands, so the padding sets the bar width and not maxBarWidth.
    const labels = Array.from({ length: 26 }, (_, i) => `Day ${i + 1}`)
    const series = ['Web', 'Social'].map((name) => ({ name, values: labels.map(() => 10) }))
    const shareLeftEmpty = (config: Partial<BarOptions>) => {
      const node = render({ data: { labels, series }, stacked: true, ...config })
      const [a, b] = ['Day 1', 'Day 2'].map((day) => bounds(barsOf(node, day)[0]?.attrs.d))
      if (!a || !b) throw new Error('expected two bars')
      return (b.left - a.right) / (b.left - a.left)
    }
    expect(shareLeftEmpty({})).toBeCloseTo(0.5, 1)
    expect(shareLeftEmpty({ groupPadding: 0.3 })).toBeCloseTo(0.3, 1)
  })

  test('rounds the data end with the given radius', () => {
    const d = (config: Partial<BarOptions>) => barsOf(render(config))[0]?.attrs.d
    expect(d({})).toContain('A4,4')
    expect(d({ radius: 0 })).toContain('A0,0')
  })

  test('every bar path has the same commands, so switching layouts animates', () => {
    const commands = (config: Partial<BarOptions>) =>
      barsOf(render(config)).map((b) => String(b.attrs.d).replace(/[^A-Z]/g, ''))
    const grouped = commands({})
    expect(
      new Set([...grouped, ...commands({ stacked: true }), ...commands({ radius: 0 })]),
    ).toEqual(new Set([grouped[0]]))
  })

  test('grows negative bars down from zero and marks them', () => {
    const node = render({
      data: { labels: ['a', 'b'], series: [{ name: 'Profit', values: [20, -10] }] },
    })
    const zero = gridLineOffset(findByClass(node, 'tc-grid-line-zero')[0])
    const [pos, neg] = barsOf(node)
    expect(pos?.attrs.class).toBe('tc-bar')
    expect(neg?.attrs.class).toBe('tc-bar tc-bar-negative')
    expect(bounds(pos?.attrs.d).bottom).toBe(zero)
    expect(bounds(neg?.attrs.d).top).toBe(zero)
  })

  test('keeps bars inside the plot area', () => {
    for (const b of barsOf(render())) {
      const { left, right, top, bottom } = bounds(b.attrs.d)
      expect(left).toBeGreaterThanOrEqual(0)
      expect(right).toBeLessThanOrEqual(size.width)
      expect(top).toBeGreaterThanOrEqual(0)
      expect(bottom).toBeLessThanOrEqual(size.height)
    }
  })

  describe('stacked', () => {
    const stackedData = {
      labels: ['Q1', 'Q2'],
      series: [
        { name: 'A', values: [30, -10] },
        { name: 'B', values: [20, 25] },
        { name: 'C', values: [10, -5] },
      ],
    }
    const stackedNode = (config: Partial<ChartConfig<BarOptions>> = {}) =>
      render({ data: stackedData, stacked: true, ...config })
    const q = (node: ReturnType<typeof render>, key: string) =>
      barsOf(node, key).map((b) => ({ ...bounds(b.attrs.d), d: String(b.attrs.d) }))

    test('draws one column per category with segments on top of each other', () => {
      const [a, b, c] = q(stackedNode(), 'Q1')
      if (!a || !b || !c) throw new Error('expected three segments')
      expect(a.left).toBe(b.left)
      expect(b.left).toBe(c.left)
      expect(a.right - a.left).toBeLessThanOrEqual(24)
      // B sits on A and C on B, separated by the 2px gap.
      expect(a.top - b.bottom).toBeCloseTo(2)
      expect(b.top - c.bottom).toBeCloseTo(2)
      expect(a.bottom).toBe(gridLineOffset(findByClass(stackedNode(), 'tc-grid-line-zero')[0]))
    })

    test('rounds only the outermost segment of each sign', () => {
      // Square corners are zero-radius arcs.
      const rounded = (seg?: { d: string }) => !seg?.d.includes('A0,0')
      const [a, b, c] = q(stackedNode(), 'Q1')
      expect([rounded(a), rounded(b), rounded(c)]).toEqual([false, false, true])
      // Q2: B is the only positive (rounded), C the outermost negative (rounded), A in between.
      const [na, nb, nc] = q(stackedNode(), 'Q2')
      expect([rounded(na), rounded(nb), rounded(nc)]).toEqual([false, true, true])
    })

    test('stacks negative values down from zero', () => {
      const node = stackedNode()
      const zero = gridLineOffset(findByClass(node, 'tc-grid-line-zero')[0])
      const [a, , c] = q(node, 'Q2')
      expect(a?.top).toBe(zero)
      expect(c?.top).toBeCloseTo((a?.bottom ?? 0) + 2)
    })

    test('uses the stack totals for the y domain', () => {
      const labels = findByClass(stackedNode(), 'tc-tick-label').map((t) => t.children[0])
      expect(labels).toContain('60')
      expect(labels).toContain('-20')
    })

    test('percent mode shows 100% columns with a percent axis', () => {
      const node = stackedNode({
        stacked: 'percent',
        data: {
          labels: ['Q1'],
          series: stackedData.series.map((s) => ({ ...s, values: [Math.abs(s.values[0] ?? 0)] })),
        },
      })
      const labels = findByClass(node, 'tc-tick-label').map((t) => t.children[0])
      expect(labels).toContain('100%')
      const [a, , c] = q(node, 'Q1')
      const zero = gridLineOffset(findByClass(node, 'tc-grid-line-zero')[0])
      expect(a?.bottom).toBe(zero)
      expect(c?.top).toBeLessThan(a?.top ?? 0)
    })

    test('reports the segment under the pointer and raw values', () => {
      const interaction = renderChart(
        { ...base, data: stackedData, stacked: true },
        size,
        's',
      ).interaction
      const [a, b] = q(stackedNode(), 'Q1')
      if (!interaction || !a || !b) throw new Error('missing')
      const cx = (a.left + a.right) / 2
      expect(interaction.hitTest(cx, (a.top + a.bottom) / 2)?.seriesIndex).toBe(0)
      expect(interaction.hitTest(cx, (b.top + b.bottom) / 2)?.seriesIndex).toBe(1)
      expect(interaction.hitTest(cx, (b.top + b.bottom) / 2)?.items.map((i) => i.value)).toEqual([
        30, 20, 10,
      ])
      expect(interaction.hitTest(cx + 40, (a.top + a.bottom) / 2)?.seriesIndex).toBeUndefined()
    })
  })

  describe('horizontal', () => {
    const hData = {
      labels: ['North', 'South', 'West'],
      series: [
        { name: '2025', values: [30, -10, 20] },
        { name: '2026', values: [40, 15, 25] },
      ],
    }
    const hNode = (config: Partial<ChartConfig<BarOptions>> = {}) =>
      render({ data: hData, orientation: 'horizontal', ...config })
    const zeroX = (node: ReturnType<typeof render>) =>
      gridLineOffset(findByClass(node, 'tc-grid-line-zero')[0])

    test('lays categories along y and grows bars right from zero', () => {
      const node = hNode()
      const [a, b] = barsOf(node, 'North').map((bar) => bounds(bar.attrs.d))
      if (!a || !b) throw new Error('expected two bars')
      expect(a.left).toBe(zeroX(node))
      expect(a.bottom - a.top).toBeLessThanOrEqual(24)
      // Grouped series sit one below the other with the 2px gap.
      expect(b.top - a.bottom).toBeCloseTo(2)
      expect(
        barsOf(node).every((bar) => String(bar.attrs.class).includes('tc-bar-horizontal')),
      ).toBe(true)
    })

    test('grows negative bars left and rounds only their data end', () => {
      const node = hNode()
      const [neg] = barsOf(node, 'South')
      expect(neg?.attrs.class).toContain('tc-bar-negative')
      expect(bounds(neg?.attrs.d).right).toBe(zeroX(node))
      expect(String(neg?.attrs.d)).toMatch(/A4,4,0,0,0/)
    })

    test('puts category labels on the left and value labels at the bottom', () => {
      const node = hNode()
      const labelsOf = (cls: string) =>
        findByClass(node, cls).flatMap((axis) => findByClass(axis, 'tc-tick-label'))
      const left = labelsOf('tc-axis-left')
      const bottom = labelsOf('tc-axis-bottom')
      expect(left.map((t) => t.children[0])).toEqual(['North', 'South', 'West'])
      expect(bottom.map((t) => t.children[0])).toContain('0')
      expect(findByClass(node, 'tc-grid-x')).toHaveLength(1)
      expect(findByClass(node, 'tc-grid-y')).toHaveLength(0)
    })

    test('stacks horizontally with gaps between segments', () => {
      const node = hNode({ stacked: true })
      const [a, b] = barsOf(node, 'West').map((bar) => bounds(bar.attrs.d))
      expect(a?.top).toBe(b?.top)
      expect((b?.left ?? 0) - (a?.right ?? 0)).toBeCloseTo(2)
    })

    test('hit tests along y and anchors at the bar end', () => {
      const interaction = renderChart(
        { ...base, data: hData, orientation: 'horizontal' },
        size,
        'h',
      ).interaction
      const [a] = barsOf(hNode(), 'West').map((bar) => bounds(bar.attrs.d))
      if (!interaction || !a) throw new Error('missing')
      const hit = interaction.hitTest((a.left + a.right) / 2, (a.top + a.bottom) / 2)
      expect(hit?.label).toBe('West')
      expect(hit?.axis).toBe('y')
      expect(hit?.seriesIndex).toBe(0)
      expect(hit?.items[0]?.x).toBeCloseTo(a.right)
      const band = highlightOf(hit, 'band')
      expect(band?.height).toBeGreaterThan(0)
      expect(band?.width).toBe(hit?.area.width)
    })
  })

  test('draws series typed line or area over the bars, through the band centers', () => {
    const node = render({
      data: {
        labels: ['Q1', 'Q2'],
        series: [
          { name: 'Spend', values: [30, 45] },
          { name: 'Leads', values: [10, 20], type: 'line' },
          { name: 'Trials', values: [5, null], type: 'area', color: '#f00' },
        ],
      },
    })
    const list = findByClass(node, 'tc-series-list')[0]
    const groups = findByClass(list ?? node, 'tc-series')
    // Bars first, then the areas, then all the lines.
    expect(groups.map((g) => g.key)).toEqual(['Spend', 'Trials', 'Leads', 'Trials'])
    expect(findByClass(groups[0] ?? node, 'tc-bar')).toHaveLength(2)
    expect(findByClass(groups[1] ?? node, 'tc-area')).toHaveLength(1)
    expect(findByClass(groups[1] ?? node, 'tc-line')).toHaveLength(0)
    expect(findByClass(groups[2] ?? node, 'tc-bar')).toHaveLength(0)
    expect(findByClass(groups[2] ?? node, 'tc-line')).toHaveLength(1)
    expect(findByClass(groups[3] ?? node, 'tc-line')).toHaveLength(1)
    // The line starts at the center of the first band, which the lone bar also fills.
    const barBox = bounds(findByClass(groups[0] ?? node, 'tc-bar')[0]?.attrs.d)
    const lineStart = String(findByClass(groups[2] ?? node, 'tc-line')[0]?.attrs.d).match(
      /^M([\d.]+),([\d.]+)/,
    )
    expect(Number(lineStart?.[1])).toBeCloseTo((barBox.left + barBox.right) / 2, 0)
    // Lines are in the tooltip and legend like any series.
    expect(bar.legend?.({ data: { series: [{ name: 'L', values: [1], type: 'line' }] } })).toEqual([
      { key: 'L', name: 'L', index: 0 },
    ])
  })

  test('keeps line series out of stacks but inside the value domain', () => {
    const node = render({
      stacked: true,
      data: {
        labels: ['Q1'],
        series: [
          { name: 'A', values: [30] },
          { name: 'B', values: [40] },
          { name: 'Target', values: [120], type: 'line' },
        ],
      },
    })
    // The stack tops out at 70, the axis still reaches the line's 120.
    const ticks = findByClass(node, 'tc-axis-y').flatMap((axis) =>
      findByClass(axis, 'tc-tick-label').map((t) => t.children.join('')),
    )
    expect(ticks.map(Number).some((t) => t >= 120)).toBe(true)
    const bars = findByClass(node, 'tc-bar').map((b) => bounds(b.attrs.d))
    expect(bars).toHaveLength(2)
    expect(bars[1]?.top).toBeLessThan(bars[0]?.top ?? 0)
  })

  test('renders empty data without errors', () => {
    expect(() => chartToString({ ...base, data: { series: [] } }, size)).not.toThrow()
    expect(() =>
      chartToString({ ...base, data: { labels: ['a'], series: [] } }, size),
    ).not.toThrow()
  })

  test('matches the snapshot', () => {
    expect(chartToString(base, size)).toMatchSnapshot()
  })
})

describe('x.rotate', () => {
  const countries = Array.from({ length: 20 }, (_, i) => `Country number ${i + 1}`)
  const many = (x: object) =>
    buildChart(
      {
        ...base,
        data: { labels: countries, series: [{ name: 'A', values: countries.map((_, i) => i) }] },
        x,
      },
      { width: 600, height: 300 },
      'b',
    )
  const xAxis = (node: ReturnType<typeof many>) => findByClass(node, 'tc-axis-x')[0] as never
  const xLabels = (node: ReturnType<typeof many>) => findByClass(xAxis(node), 'tc-tick-label')

  test('turns the labels 90° and keeps one per category', () => {
    expect(xLabels(many({})).length).toBeLessThan(countries.length)
    const turned = xLabels(many({ rotate: true }))
    expect(turned).toHaveLength(countries.length)
    expect(turned[0]?.attrs.transform).toBe('rotate(-90)')
    expect(turned[0]?.attrs['text-anchor']).toBe('end')
  })

  test('leaves room below the plot for the longest label', () => {
    // The axis sits on the bottom edge of the plot: `translate(x, edge)`.
    const edge = (node: ReturnType<typeof many>) =>
      Number(
        /,(-?[\d.]+)px\)/.exec(String(findByClass(xAxis(node), 'tc-tick')[0]?.attrs.style))?.[1],
      )
    expect(edge(many({}))).toBeGreaterThan(250)
    expect(edge(many({ rotate: true }))).toBeLessThan(edge(many({})) - 50)
  })

  test('is ignored in horizontal bars', () => {
    const node = buildChart({ ...base, orientation: 'horizontal', x: { rotate: true } }, size, 'b')
    expect(JSON.stringify(node)).not.toContain('rotate(-90)')
  })
})

describe('staggered entrance', () => {
  const at = (config: Partial<ChartConfig<BarOptions>> = {}) =>
    findByClass(render(config), 'tc-bar').map((b) => String(b.attrs.style))

  test('every bar carries its place among the categories, 0…1', () => {
    // Series 2025 has no Q3 bar; series 2026 has all four.
    expect(at()).toEqual([
      '--tc-at:0',
      '--tc-at:0.33',
      '--tc-at:1',
      '--tc-at:0',
      '--tc-at:0.33',
      '--tc-at:0.67',
      '--tc-at:1',
    ])
  })

  test('a single category comes in at once', () => {
    expect(at({ data: { labels: ['Q1'], series: [{ name: 'S', values: [3] }] } })).toEqual([
      '--tc-at:0',
    ])
  })
})

describe('stacked entrance', () => {
  const data = {
    labels: ['Q1'],
    series: [
      { name: 'A', values: [10] },
      { name: 'B', values: [20] },
      { name: 'C', values: [-5] },
      { name: 'D', values: [10] },
    ],
  }
  /** The insets of each segment's clip, `[from, to]` (top, right, bottom, left). */
  const clips = (config: Partial<ChartConfig<BarOptions>> = {}) =>
    findByClass(render({ data, stacked: true, ...config }), 'tc-bar-stacked').map((b) =>
      ['from', 'to'].map((end) =>
        (String(b.attrs.style).match(`--tc-clip-${end}:inset\\(([^)]+)`)?.[1] ?? '')
          .split(' ')
          .map(Number.parseFloat),
      ),
    ) as [number[], number[]][]

  test.each([
    ['vertical', false, 0, 2],
    ['horizontal', false, 1, 3],
    // Mirrored: bars grow to the left.
    ['horizontal', true, 3, 1],
  ] as const)(
    '%s segments (rtl: %s) come one after another',
    (orientation, rtl, side, opposite) => {
      const [a, b, c, d] = clips({ orientation, rtl }) as [number[], number[]][]
      // Each segment is whole once the clip has run as far as its own end: 1/4, 3/4 and all of it.
      const share = (clip?: [number[], number[]]) => {
        const [from, to] = clip as [number[], number[]]
        return (from[side] as number) / ((from[side] as number) - (to[side] as number))
      }
      expect(share(a)).toBeCloseTo(0.25, 2)
      expect(share(b)).toBeCloseTo(0.75, 2)
      expect(share(d)).toBeCloseTo(1, 2)
      // Negative values grow the other way, on their own.
      expect(c?.[0][side]).toBe(0)
      expect(c?.[0][opposite]).toBeGreaterThan(0)
      expect(c?.[1][opposite]).toBe(0)
    },
  )

  test('bars side by side grow on their own', () => {
    expect(clips({ stacked: false })).toEqual([])
  })
})

describe('fill: gradient', () => {
  const masks = (config: Partial<ChartConfig<BarOptions>>) =>
    findByClass(render(config), 'tc-bar').map((b) => b.attrs.mask)

  test('masks each bar the way it grows, from its data end', () => {
    const data = { labels: ['A', 'B'], series: [{ name: 'S', values: [3, -2] }] }
    expect(masks({ data, fill: 'gradient' })).toEqual([
      'url(#b-bar-fade-up)',
      'url(#b-bar-fade-down)',
    ])
    expect(masks({ data, fill: 'gradient', orientation: 'horizontal' })).toEqual([
      'url(#b-bar-fade-right)',
      'url(#b-bar-fade-left)',
    ])
    // A right-to-left chart grows its horizontal bars the other way.
    expect(masks({ data, fill: 'gradient', orientation: 'horizontal', rtl: true })).toEqual([
      'url(#b-bar-fade-left)',
      'url(#b-bar-fade-right)',
    ])
  })

  test('defines the four masks only with the gradient', () => {
    const html = (fill?: 'gradient' | 'solid') => chartToString({ ...base, fill }, size)
    expect(html('gradient').match(/<mask id="b-bar-fade-(up|down|right|left)"/g)).toHaveLength(4)
    expect(html('gradient')).toContain('class="tc-bar-fade-end"')
    expect(html()).not.toContain('<mask')
    expect(masks({})).toEqual(masks({}).map(() => undefined))
  })
})

describe('track', () => {
  /** x, top and bottom of each path, from its `d` (M x,bottom L x,top …). */
  const box = (d: unknown) => {
    const [x = 0, a = 0, , b = 0] = [...String(d).matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]))
    return { x, a, b }
  }

  test('draws one track per bar column, under the bars and across the plot', () => {
    const node = render({ track: true })
    const tracks = findByClass(node, 'tc-bar-track')
    // Two series × four categories (Q3 has one bar, its track stays).
    expect(tracks).toHaveLength(8)
    const bars = findByClass(node, 'tc-bar')
    const xs = new Set(tracks.map((t) => box(t.attrs.d).x))
    for (const b of bars) expect(xs.has(box(b.attrs.d).x)).toBe(true)
    const heights = new Set(tracks.map((t) => box(t.attrs.d).a - box(t.attrs.d).b))
    expect(heights.size).toBe(1)
    const html = chartToString({ ...base, track: true }, size)
    expect(html.indexOf('tc-bar-tracks')).toBeLessThan(html.indexOf('tc-bar"'))
    expect(chartToString(base, size)).not.toContain('tc-bar-track')
  })

  test('a stack shares one track, and horizontal tracks run across', () => {
    expect(findByClass(render({ track: true, stacked: true }), 'tc-bar-track')).toHaveLength(4)
    const [track] = findByClass(render({ track: true, orientation: 'horizontal' }), 'tc-bar-track')
    const [bar] = findByClass(render({ track: true, orientation: 'horizontal' }), 'tc-bar')
    // Same top edge as the first bar, longer than it.
    const y = (d: unknown) => Number(String(d).split(',')[1])
    expect(y(track?.attrs.d)).toBe(y(bar?.attrs.d))
  })
})

describe('series.dashFrom', () => {
  test('bars after the label are a forecast', () => {
    const node = render({
      data: {
        labels: ['Q1', 'Q2', 'Q3', 'Q4'],
        series: [{ name: 'S', values: [1, 2, 3, 4], dashFrom: 'Q2' }],
      },
    })
    expect(
      findByClass(node, 'tc-bar').map((b) => String(b.attrs.class).includes('tc-bar-forecast')),
    ).toEqual([false, false, true, true])
    expect(findByClass(render(), 'tc-bar-forecast')).toHaveLength(0)
  })
})
