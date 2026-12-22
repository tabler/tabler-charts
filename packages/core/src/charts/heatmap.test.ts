import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, chartToString } from '../chart.ts'
import type { Interaction } from '../interaction.ts'
import { chartInteraction, findByClass, highlightOf, renderOf, tableOf } from '../test-utils.ts'
import { h } from '../vnode.ts'
import { type HeatmapOptions, heatmap } from './heatmap.ts'

const size = { width: 300, height: 120 }
const base: ChartConfig<HeatmapOptions> = {
  type: heatmap,
  id: 'h',
  locale: 'en-US',
  data: {
    labels: ['W1', 'W2', 'W3'],
    series: [
      { name: 'Mon', values: [0, 5, 10] },
      { name: 'Tue', values: [2, null, 8] },
    ],
  },
}

const render = (config: Partial<ChartConfig<HeatmapOptions>> = {}) =>
  buildChart({ ...base, ...config }, size, 'h')

const interactionOf = (config: Partial<ChartConfig<HeatmapOptions>> = {}): Interaction =>
  chartInteraction({ ...base, ...config }, size, 'h')

const heat = (node: ReturnType<typeof render>) =>
  findByClass(node, 'tc-cell').map((c) => c.attrs.style ?? null)

describe('heatmap', () => {
  test('draws one keyed row per series and one cell per label', () => {
    const node = render()
    expect(node.attrs.class).toBe('tc-chart tc-chart-heatmap tc-colors-value')
    const rows = findByClass(node, 'tc-heatmap-row')
    expect(rows.map((r) => r.key)).toEqual(['Mon', 'Tue'])
    expect(findByClass(rows[0] ?? node, 'tc-cell').map((c) => c.key)).toEqual(['W1', 'W2', 'W3'])
    expect(findByClass(node, 'tc-cell-empty')).toHaveLength(1)
  })

  test('shades cells by value from a floor to the full color', () => {
    // 0 → floor (8%), 5 → halfway, 10 → full; the missing cell has no shade.
    expect(heat(render())).toEqual([
      '--tc-heat:8%',
      '--tc-heat:54%',
      '--tc-heat:100%',
      '--tc-heat:26.4%',
      null,
      '--tc-heat:81.6%',
    ])
    // A fixed max makes the same values lighter.
    expect(heat(render({ max: 20 }))[2]).toBe('--tc-heat:54%')
  })

  test('labels rows on the left and columns along the bottom', () => {
    const node = render()
    const labels = (cls: string) =>
      findByClass(findByClass(node, cls)[0] ?? node, 'tc-tick-label').map((t) =>
        t.children.join(''),
      )
    expect(labels('tc-axis-left')).toEqual(['Mon', 'Tue'])
    expect(labels('tc-axis-bottom')).toEqual(['W1', 'W2', 'W3'])
    expect(findByClass(render({ x: { show: false }, y: { show: false } }), 'tc-axis')).toEqual([])
  })

  test('column labels can stand above the grid', () => {
    const node = render({ x: { position: 'top' } })
    const top = findByClass(node, 'tc-axis-top')[0] ?? node
    expect(findByClass(top, 'tc-tick-label').map((t) => t.children.join(''))).toEqual([
      'W1',
      'W2',
      'W3',
    ])
    expect(findByClass(node, 'tc-axis-bottom')).toEqual([])
    // The grid moves down by the room the labels had below it, and ends near the chart's edge.
    const ys = (n: ReturnType<typeof render>) =>
      findByClass(n, 'tc-cell').map((c) => Number(c.attrs.y) + Number(c.attrs.height))
    const [first, last] = [Math.min(...ys(node)), Math.max(...ys(node))]
    expect(first).toBeGreaterThan(Math.min(...ys(render())) + 10)
    expect(last).toBeGreaterThan(size.height - 6)
    // Long names at the ends still get their room beside the grid.
    const long = {
      labels: ['Warehouse Northwest', 'b', 'Warehouse Southeast'],
      series: base.data.series,
    }
    const xs = findByClass(
      render({ x: { position: 'top' }, y: { show: false }, data: long }),
      'tc-cell',
    )
    expect(Number(xs[0]?.attrs.x)).toBeGreaterThan(8)
  })

  test('keeps a gap between cells and rounds the corners', () => {
    const cells = findByClass(render({ gap: 4, radius: 2 }), 'tc-cell')
    const [a, b] = cells.map((c) => ({ x: Number(c.attrs.x), w: Number(c.attrs.width) }))
    expect((b?.x ?? 0) - ((a?.x ?? 0) + (a?.w ?? 0))).toBeCloseTo(4, 1)
    expect(cells[0]?.attrs.rx).toBe(2)
  })

  test('hit testing finds the cell under the pointer', () => {
    const interaction = interactionOf()
    expect(interaction.count).toBe(3)
    const cells = findByClass(render(), 'tc-cell')
    const center = (i: number) => {
      const c = cells[i]
      return [
        Number(c?.attrs.x) + Number(c?.attrs.width) / 2,
        Number(c?.attrs.y) + Number(c?.attrs.height) / 2,
      ] as const
    }
    // Tuesday, W3.
    const hit = interaction.hitTest(...center(5))
    expect(hit?.index).toBe(2)
    expect(hit?.seriesIndex).toBe(1)
    expect(hit?.title).toBe('W3')
    expect(hit?.items.map((i) => i.text)).toEqual(['10', '8'])
    expect(highlightOf(hit, 'halo')?.d).toMatch(/^M.*Z$/)
    // Keyboard: a column with a row picked.
    expect(interaction.hitIndex(1, 1)?.items[1]?.text).toBe('–')
    expect(interaction.hitTest(0, 0)).toBeNull()
  })

  test('lists the values as a table', () => {
    const table = tableOf(base, 100)
    expect(table?.columns).toEqual(['', 'Mon', 'Tue'])
    expect(table?.rows[0]).toEqual(['W1', '0', '2'])
  })

  test('renders empty and flat data without NaN', () => {
    for (const data of [
      { series: [] },
      { labels: [], series: [{ name: 'A', values: [] }] },
      { labels: ['a', 'b'], series: [{ name: 'A', values: [3, 3] }] },
    ]) {
      const svg = chartToString({ ...base, data }, size)
      expect(svg).not.toContain('NaN')
    }
  })

  describe('levels and scale', () => {
    test('levels shade the cells in steps: the lightest for the low end, then the next step up', () => {
      // 0 → the floor, 2 → step 1 of 2 (54%), 5 → step 1, 8 and 10 → step 2.
      expect(heat(render({ levels: 2 }))).toEqual([
        '--tc-heat:8%',
        '--tc-heat:54%',
        '--tc-heat:100%',
        '--tc-heat:54%',
        null,
        '--tc-heat:100%',
      ])
      // Through colors, a value takes the nearest step.
      expect(heat(render({ levels: 2, colors: ['#fff', '#888', '#000'] }))).toEqual([
        '--tc-cell-fill:#fff',
        '--tc-cell-fill:#888',
        '--tc-cell-fill:#000',
        '--tc-cell-fill:#fff',
        null,
        '--tc-cell-fill:#000',
      ])
      // Junk is no levels.
      expect(heat(render({ levels: Number.NaN }))).toEqual(heat(render()))
    })

    const scaleOf = (config: Partial<ChartConfig<HeatmapOptions>>) => {
      const node = render(config)
      const scale = findByClass(node, 'tc-heatmap-scale')[0]
      return {
        node,
        names: scale && findByClass(scale, 'tc-tick-label').map((t) => t.children.join('')),
        shades: scale && findByClass(scale, 'tc-cell').map((c) => c.attrs.style),
      }
    }

    test('the scale has one swatch per shade between its two names', () => {
      expect(scaleOf({}).names).toBeUndefined()
      expect(scaleOf({ scale: true, levels: 2 })).toMatchObject({
        names: ['Less', 'More'],
        shades: ['--tc-heat:8%', '--tc-heat:54%', '--tc-heat:100%'],
      })
      // Without levels it samples five shades; the ends can be named.
      const named = scaleOf({ scale: { low: 'Mniej', high: 'Więcej' } })
      expect(named.names).toEqual(['Mniej', 'Więcej'])
      expect(named.shades).toHaveLength(5)
      // Through colors, the ends are the values.
      expect(
        scaleOf({ scale: true, colors: ['#fff', '#000'], format: { suffix: ' h' } }).names,
      ).toEqual(['0 h', '10 h'])
    })

    test('the scale stands below the column labels, inside the chart, and takes its room from the grid', () => {
      const bottom = (node: ReturnType<typeof render>, cls: string) =>
        Math.max(
          ...findByClass(node, cls)
            .flatMap((g) => findByClass(g, 'tc-cell'))
            .map((c) => Number(c.attrs.y) + Number(c.attrs.height)),
        )
      const plain = render()
      const { node } = scaleOf({ scale: true })
      expect(bottom(node, 'tc-heatmap-cells')).toBeLessThan(bottom(plain, 'tc-heatmap-cells'))
      expect(bottom(node, 'tc-heatmap-scale')).toBeLessThanOrEqual(size.height)
      const swatches = findByClass(findByClass(node, 'tc-heatmap-scale')[0] ?? node, 'tc-cell')
      expect(Number(swatches[0]?.attrs.y)).toBeGreaterThan(bottom(node, 'tc-heatmap-cells') + 16)
    })

    test('ranges and rows colored by series have a legend instead of the scale', () => {
      const ranges = [
        { to: 5, color: '#d63939' },
        { from: 5, color: '#2fb344' },
      ]
      expect(scaleOf({ scale: true, ranges }).names).toBeUndefined()
      expect(scaleOf({ scale: true, colorBy: 'series' }).names).toBeUndefined()
    })

    test('read right to left, the scale is mirrored: the low end on the start side', () => {
      const x = (config: Partial<ChartConfig<HeatmapOptions>>) =>
        findByClass(
          findByClass(render({ scale: true, ...config }), 'tc-heatmap-scale')[0] ?? h('g', {}),
          'tc-tick-label',
        ).map((t) => Number(t.attrs.x))
      const [low, high] = x({})
      const [rtlLow, rtlHigh] = x({ rtl: true })
      expect(low).toBeLessThan(high as number)
      expect(rtlLow).toBeGreaterThan(rtlHigh as number)
    })
  })

  describe('outlines', () => {
    const box = (n: { attrs: Record<string, unknown> } | undefined) => ({
      x: Number(n?.attrs.x),
      y: Number(n?.attrs.y),
      right: Number(n?.attrs.x) + Number(n?.attrs.width),
      bottom: Number(n?.attrs.y) + Number(n?.attrs.height),
    })
    const outlinesOf = (config: Partial<ChartConfig<HeatmapOptions>>) =>
      findByClass(render(config), 'tc-heatmap-outline')

    test('draws a line around a run of cells, just outside them', () => {
      const node = render({ outlines: [{ series: 'Tue', x: ['W2', 'W3'] }] })
      const cells = findByClass(node, 'tc-cell').map(box)
      const [line] = findByClass(node, 'tc-heatmap-outline').map(box)
      // Tuesday is the second row: cells 3…5.
      expect(line?.x).toBeCloseTo((cells[4]?.x ?? 0) - 2, 1)
      expect(line?.right).toBeCloseTo((cells[5]?.right ?? 0) + 2, 1)
      expect(line?.y).toBeCloseTo((cells[4]?.y ?? 0) - 2, 1)
      expect(line?.bottom).toBeCloseTo((cells[4]?.bottom ?? 0) + 2, 1)
    })

    test('one cell, a block over rows, and ends in any order', () => {
      const node = render({
        outlines: [
          { series: 'Mon', x: 'W1', id: 'one', class: 'mine' },
          { series: ['Tue', 'Mon'], x: ['W3', 'W2'] },
        ],
      })
      const cells = findByClass(node, 'tc-cell').map(box)
      const [one, block] = findByClass(node, 'tc-heatmap-outline')
      expect(one?.key).toBe('one')
      expect(one?.attrs.class).toBe('tc-heatmap-outline mine')
      expect(box(one).right).toBeCloseTo((cells[0]?.right ?? 0) + 2, 1)
      expect(box(block).x).toBeCloseTo((cells[1]?.x ?? 0) - 2, 1)
      expect(box(block).bottom).toBeCloseTo((cells[5]?.bottom ?? 0) + 2, 1)
    })

    test('follows the columns read right to left', () => {
      const node = render({ rtl: true, outlines: [{ series: 'Mon', x: ['W1', 'W2'] }] })
      const cells = findByClass(node, 'tc-cell').map(box)
      const [line] = findByClass(node, 'tc-heatmap-outline').map(box)
      expect(line?.x).toBeCloseTo((cells[1]?.x ?? 0) - 2, 1)
      expect(line?.right).toBeCloseTo((cells[0]?.right ?? 0) + 2, 1)
    })

    test('leaves out what names no row or column, a hidden row, and junk', () => {
      expect(outlinesOf({ outlines: [{ series: 'Sun', x: 'W1' }] })).toEqual([])
      expect(outlinesOf({ outlines: [{ series: 'Mon', x: ['W1', 'W9'] }] })).toEqual([])
      expect(
        outlinesOf({
          colorBy: 'series',
          data: {
            ...base.data,
            series: base.data.series.map((s) => (s.name === 'Tue' ? { ...s, hidden: true } : s)),
          },
          outlines: [{ series: 'Tue', x: 'W1' }],
        }),
      ).toEqual([])
      const junk = [null, 5, {}, { series: 'Mon' }, { series: ['Mon'], x: 'W1' }] as never
      expect(outlinesOf({ outlines: junk })).toEqual([])
      // Classes that are not text are dropped.
      const odd = [
        { series: 'Mon', x: 'W1', class: 5 },
        { series: 'Mon', x: 'W2', class: ['a', {}, 'b'] },
      ]
      expect(outlinesOf({ outlines: odd as never }).map((o) => o.attrs.class)).toEqual([
        'tc-heatmap-outline',
        'tc-heatmap-outline a b',
      ])
      expect(findByClass(render(), 'tc-heatmap-outlines')).toEqual([])
    })
  })

  describe('ranges', () => {
    const ranges = [
      { to: 3, color: '#d63939', name: 'Low' },
      { from: 3, to: 8, color: '#f59f00', name: 'Mid' },
      { from: 8, color: '#2fb344', name: 'High' },
    ]

    test('paints each cell in the color of its range', () => {
      // Values: 0, 5, 10 / 2, –, 8 → Low, Mid, High / Low, empty, High.
      expect(heat(render({ ranges }))).toEqual([
        '--tc-cell-fill:#d63939',
        '--tc-cell-fill:#f59f00',
        '--tc-cell-fill:#2fb344',
        '--tc-cell-fill:#d63939',
        null,
        '--tc-cell-fill:#2fb344',
      ])
    })

    test('lists the ranges in the legend, and a hidden range draws empty cells', () => {
      expect(heatmap.legend?.({ ...base, ranges })).toEqual([
        { key: 'Low', name: 'Low', index: 0, color: '#d63939' },
        { key: 'Mid', name: 'Mid', index: 1, color: '#f59f00' },
        { key: 'High', name: 'High', index: 2, color: '#2fb344' },
      ])
      const unnamed = heatmap.legend?.({ ...base, ranges: ranges.map(({ name: _, ...r }) => r) })
      expect(unnamed?.map((i) => i.name)).toEqual(['< 3', '3–8', '≥ 8'])
      expect(findByClass(render({ ranges }), 'tc-cell-empty')).toHaveLength(1)
      // Hiding "High" from the legend empties its two cells (plus the missing one).
      const { content } = renderOf(
        { ...base, ranges },
        { width: 300, height: 120 },
        {
          hidden: new Set(['High']),
        },
      )
      const cells = findByClass(h('g', null, content), 'tc-cell')
      expect(cells.filter((c) => String(c.attrs.class).includes('tc-cell-empty'))).toHaveLength(3)
    })

    test('the legend names follow the locale, the table the value format', () => {
      const config = {
        ...base,
        locale: 'de-DE',
        format: { minimumFractionDigits: 2 },
        ranges: [
          { from: 0, to: 1234.5, color: 'red' },
          { from: 1234.5, color: 'blue' },
        ],
      }
      expect(heatmap.legend?.(config).map((item) => item.name)).toEqual([
        '0,00–1.234,50',
        '≥ 1.234,50',
      ])
      expect(tableOf(config, 10)?.rows[0]).toEqual(['W1', '0,00', '2,00'])
    })

    test('the tooltip names the range of each value', () => {
      const hit = interactionOf({ ranges }).hitIndex(2, 0)
      expect(hit?.items.map((i) => i.text)).toEqual(['10 · High', '8 · High'])
      expect(hit?.items[0]?.color).toBe('#2fb344')
    })
  })

  describe('colors', () => {
    test('interpolates through the stops in oklab, from min to max', () => {
      const styles = heat(render({ colors: ['#0000ff', '#ffffff', '#ff0000'] }))
      // 0 → first stop, 5 → middle stop, 10 → last stop; 2 is 40% into the first segment.
      expect(styles[0]).toBe('--tc-cell-fill:#0000ff')
      expect(styles[1]).toBe('--tc-cell-fill:#ffffff')
      expect(styles[2]).toBe('--tc-cell-fill:#ff0000')
      expect(styles[3]).toBe('--tc-cell-fill:color-mix(in oklab,#ffffff 40%,#0000ff)')
      expect(heatmap.legend?.({ ...base, colors: ['#000', '#fff'] })).toEqual([])
    })

    test('mid places the middle color on a value, for diverging data', () => {
      const data = {
        labels: ['a', 'b', 'c', 'd'],
        series: [{ name: 'Δ', values: [-2, 0, 1, 8] }],
      }
      const styles = heat(render({ data, colors: ['blue', 'gray', 'red'], mid: 0 }))
      expect(styles[0]).toBe('--tc-cell-fill:blue')
      expect(styles[1]).toBe('--tc-cell-fill:gray')
      // 1 is an eighth of the way from 0 to 8: 12.5% into the upper half.
      expect(styles[2]).toBe('--tc-cell-fill:color-mix(in oklab,red 12.5%,gray)')
      expect(styles[3]).toBe('--tc-cell-fill:red')
    })
  })

  describe('colorBy: series', () => {
    test('gives every row its palette slot and lists the rows in the legend', () => {
      const node = render({ colorBy: 'series' })
      const rows = findByClass(node, 'tc-heatmap-row')
      expect(rows.map((r) => r.attrs.class)).toEqual([
        'tc-heatmap-row tc-series tc-series-1',
        'tc-heatmap-row tc-series tc-series-2',
      ])
      // Still one shade per value, now towards each row's color.
      expect(heat(node)[2]).toBe('--tc-heat:100%')
      expect(heatmap.legend?.({ ...base, colorBy: 'series' })?.map((i) => i.key)).toEqual([
        'Mon',
        'Tue',
      ])
      const hit = interactionOf({ colorBy: 'series' }).hitIndex(2, 1)
      expect(hit?.items[1]?.color).toContain('var(--tc-color-2) 81.6%')
    })

    test('a row hidden from the legend leaves the grid, keeping the others in their slot', () => {
      const node = buildChart(
        {
          ...base,
          colorBy: 'series',
          data: {
            ...base.data,
            series: base.data.series.map((s, i) => (i === 0 ? { ...s, hidden: true } : s)),
          },
        },
        size,
        'h',
      )
      const rows = findByClass(node, 'tc-heatmap-row')
      expect(rows.map((r) => r.key)).toEqual(['Tue'])
      expect(rows[0]?.attrs.class).toContain('tc-series-2')
    })

    describe('with the first row hidden', () => {
      const config: ChartConfig<HeatmapOptions> = {
        ...base,
        colorBy: 'series',
        data: {
          labels: ['x', 'y', 'z'],
          series: [
            { name: 'A', values: [1, 2, 3], hidden: true },
            { name: 'B', values: [4, 5, 6] },
            { name: 'C', values: [7, 8, 9] },
          ],
        },
      }

      test('hits carry the index of the series in the data', () => {
        const interaction = interactionOf(config)
        const hit = interaction.hitIndex(0, 2)
        expect(hit?.items.map((i) => [i.name, i.seriesIndex])).toEqual([
          ['B', 1],
          ['C', 2],
        ])
        expect(hit?.seriesIndex).toBe(2)
        expect(interaction.hitIndex(0, 1)?.seriesIndex).toBe(1)
        // No series picked, or a hidden one: the first visible row.
        expect(interaction.hitIndex(0)?.seriesIndex).toBe(1)
        expect(interaction.hitIndex(0, 0)?.seriesIndex).toBe(1)

        // The pointer over each cell of the first column.
        const cells = findByClass(buildChart(config, size, 'h'), 'tc-cell')
        const under = [cells[0], cells[3]].map((c) =>
          interaction.hitTest(Number(c?.attrs.x) + 1, Number(c?.attrs.y) + 1),
        )
        expect(under.map((h) => h?.seriesIndex)).toEqual([1, 2])
      })
    })
  })
})
