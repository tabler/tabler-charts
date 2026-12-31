import '../end-labels.ts'
import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, chartToString, renderChart } from '../chart.ts'
import { findByClass } from '../test-utils.ts'
import { resolveLabels, valueDomain } from './cartesian.ts'
import { type LineOptions, line } from './line.ts'

const size = { width: 400, height: 200 }

const base: ChartConfig<LineOptions> = {
  type: line,
  id: 't',
  locale: 'en-US',
  data: {
    labels: ['Jan', 'Feb', 'Mar', 'Apr'],
    series: [
      { name: 'Sales', values: [10, 30, 20, 40] },
      { name: 'Costs', values: [5, 15, null, 25] },
    ],
  },
}

const render = (config: Partial<ChartConfig<LineOptions>> = {}) =>
  buildChart({ ...base, ...config }, size, 't')

describe('resolveLabels()', () => {
  test('uses labels or 1…n for the longest series', () => {
    expect(resolveLabels({ labels: ['a'], series: [] })).toEqual(['a'])
    expect(
      resolveLabels({
        series: [
          { name: 'a', values: [1, 2] },
          { name: 'b', values: [1, 2, 3] },
        ],
      }),
    ).toEqual([1, 2, 3])
    expect(resolveLabels({ series: [] })).toEqual([])
  })
})

describe('valueDomain()', () => {
  const data = { series: [{ name: 's', values: [12, 47, null, 30] }] }

  test('niced data extent, optionally including zero', () => {
    expect(valueDomain(data, {}, false, 5)).toEqual([10, 50])
    expect(valueDomain(data, {}, true, 5)).toEqual([0, 50])
    expect(valueDomain(data, { zero: true }, false, 5)).toEqual([0, 50])
  })

  test('respects min, max and nice: false', () => {
    expect(valueDomain(data, { min: 0, max: 100 }, false, 5)).toEqual([0, 100])
    expect(valueDomain(data, { min: 5 }, false, 5)).toEqual([5, 50])
    expect(valueDomain(data, { nice: false }, false, 5)).toEqual([12, 47])
  })

  test('gives flat and empty data a visible range', () => {
    expect(valueDomain({ series: [] }, {}, false, 5)).toEqual([0, 1])
    expect(valueDomain({ series: [{ name: 's', values: [0, 0] }] }, {}, true, 5)).toEqual([0, 1])
    expect(
      valueDomain({ series: [{ name: 's', values: [50, 50] }] }, { nice: false }, false, 5),
    ).toEqual([45, 55])
  })
})

describe('line', () => {
  test('renders one keyed, 1-based series group per series', () => {
    const groups = findByClass(render(), 'tc-series')
    expect(groups.map((g) => g.key)).toEqual(['Sales', 'Costs'])
    expect(groups.map((g) => g.attrs.class)).toEqual([
      'tc-series tc-series-1',
      'tc-series tc-series-2',
    ])
    expect(groups[0]?.attrs['data-series']).toBe('Sales')
    expect(findByClass(render(), 'tc-line')).toHaveLength(2)
  })

  test('marks the root svg with the chart type', () => {
    expect(render().attrs.class).toBe('tc-chart tc-chart-line')
  })

  test('leaves gaps for null values unless connectNulls is set', () => {
    const d = (config: Partial<LineOptions>) =>
      findByClass(render(config), 'tc-line')[1]?.attrs.d as string
    expect(d({ curve: 'linear' }).match(/M/g)).toHaveLength(2)
    expect(d({ curve: 'linear', connectNulls: true }).match(/M/g)).toHaveLength(1)
  })

  test('draws points on none, the last or all values', () => {
    expect(findByClass(render(), 'tc-point')).toHaveLength(0)
    expect(findByClass(render({ points: 'last' }), 'tc-point')).toHaveLength(2)
    expect(findByClass(render({ points: 'all' }), 'tc-point')).toHaveLength(7)
    expect(findByClass(render({ points: 'all', pointRadius: 6 }), 'tc-point')[0]?.attrs.r).toBe(6)
  })

  test('applies custom series colors and classes', () => {
    const groups = findByClass(
      render({
        data: {
          labels: ['a'],
          series: [{ name: 'A', values: [1], color: '#066fd1', class: 'is-main', id: 'a1' }],
        },
      }),
      'tc-series',
    )
    expect(groups[0]?.attrs).toMatchObject({
      class: 'tc-series tc-series-1 is-main',
      style: '--tc-series-color:#066fd1',
    })
    expect(groups[0]?.key).toBe('a1')
  })

  test('dashes and widens lines per series through css variables', () => {
    const styles = findByClass(
      render({
        data: {
          labels: ['a'],
          series: [
            { name: 'A', values: [1], dash: 4, width: 1 },
            { name: 'B', values: [1], dash: '6 3', color: '#f00' },
            { name: 'C', values: [1] },
          ],
        },
      }),
      'tc-series',
    ).map((g) => g.attrs.style)
    expect(styles).toEqual([
      '--tc-series-dash:4px;--tc-series-width:1px',
      '--tc-series-color:#f00;--tc-series-dash:6 3',
      undefined,
    ])
  })

  test('fills the area when asked', () => {
    expect(findByClass(render(), 'tc-area')).toHaveLength(0)
    expect(findByClass(render({ area: true }), 'tc-area')).toHaveLength(2)
  })

  test('clips series to the plot area with a chart-unique id', () => {
    const svg = chartToString({ ...base, id: 'sales' }, size)
    expect(svg).toContain('<clipPath id="sales-clip">')
    expect(svg).toContain('clip-path="url(#sales-clip)"')
  })

  test('renders axes and grid with formatted labels', () => {
    const svg = chartToString(
      { ...base, y: { format: { style: 'currency', currency: 'USD' } } },
      size,
    )
    expect(svg).toContain('>$40</text>')
    expect(svg).toContain('>Jan</text>')
    expect(svg).toContain('class="tc-grid tc-grid-y"')
  })

  test('hides axes and grid on request', () => {
    const svg = chartToString(
      { ...base, x: { show: false }, y: { show: false, grid: false } },
      size,
    )
    expect(svg).not.toContain('tc-axis')
    expect(svg).not.toContain('tc-grid')
  })

  describe('without axes', () => {
    const bare = { x: { show: false }, y: { show: false, grid: false } }
    /** Where the line starts and ends. */
    const extent = (options: object) => {
      const [path] = findByClass(render(options), 'tc-line')
      const d = String(path?.attrs.d)
      const last = d.match(/(-?[\d.]+),-?[\d.]+$/)?.[1]
      return [Number.parseFloat(d.slice(1)), Number(last)]
    }

    test('the line runs to the sides of the chart', () => {
      expect(extent(bare)).toEqual([0, size.width])
    })

    test('padding still adds space', () => {
      expect(extent({ ...bare, padding: 4 })).toEqual([4, size.width - 4])
    })

    test('dots, end labels and titles keep their room', () => {
      expect(extent({ ...bare, points: 'all' })).toEqual([8, size.width - 8])
      expect(extent({ ...bare, endLabels: true })[1]).toBeLessThan(size.width - 8)
      expect(extent({ ...bare, x: { show: false, title: 'Month' } })[0]).toBe(8)
    })
  })

  test('keeps every mark inside the chart bounds', () => {
    const node = render({ points: 'all' })
    for (const point of findByClass(node, 'tc-point')) {
      const { cx, cy, r } = point.attrs as { cx: number; cy: number; r: number }
      expect(cx - r).toBeGreaterThanOrEqual(0)
      expect(cx + r).toBeLessThanOrEqual(size.width)
      expect(cy - r).toBeGreaterThanOrEqual(0)
      expect(cy + r).toBeLessThanOrEqual(size.height)
    }
  })

  test('renders empty data without errors', () => {
    expect(() => chartToString({ ...base, data: { series: [] } }, size)).not.toThrow()
    expect(() => chartToString({ ...base, data: { labels: [], series: [] } }, size)).not.toThrow()
    expect(() =>
      chartToString(
        { ...base, data: { labels: ['a'], series: [{ name: 's', values: [null] }] } },
        size,
      ),
    ).not.toThrow()
  })

  test('does not ask a custom x.format about labels that are not there', () => {
    const format = (label: unknown) => (label as string).toUpperCase()
    expect(() =>
      chartToString({ ...base, data: { labels: [], series: [] }, x: { format } }, size),
    ).not.toThrow()
  })

  test('matches the snapshot', () => {
    expect(chartToString({ ...base, points: 'last' }, size)).toMatchSnapshot()
  })
})

describe('series.dashFrom', () => {
  const dashed = (dashFrom: unknown, dash?: number | string) =>
    render({
      data: {
        labels: ['Jan', 'Feb', 'Mar', 'Apr'],
        series: [{ name: 'Sales', values: [10, 30, 20, 40], dashFrom, dash } as never],
      },
    })

  test('draws the line twice, clipped at the label: solid before, dashed after', () => {
    const node = dashed('Mar')
    const [solid, tail] = findByClass(node, 'tc-line')
    expect(findByClass(node, 'tc-line')).toHaveLength(2)
    expect(solid?.attrs.d).toBe(tail?.attrs.d)
    expect(solid?.attrs['clip-path']).toBe('url(#t-solid-0)')
    expect(tail?.attrs['clip-path']).toBe('url(#t-dashed-0)')
    expect(String(tail?.attrs.style)).toContain('--tc-series-dash:5 4')
    // The two clips meet at the label.
    const html = chartToString(
      {
        ...base,
        data: {
          labels: base.data.labels,
          series: [{ name: 'S', values: [1, 2, 3, 4], dashFrom: 'Mar' }],
        },
      },
      size,
    )
    expect(html.match(/<clipPath id="[^"]+-(solid|dashed)-0"/g)).toHaveLength(2)
  })

  test('takes the dash of the series, and keeps it off the solid part', () => {
    const node = dashed('Feb', 2)
    expect(String(findByClass(node, 'tc-line-dashed')[0]?.attrs.style)).toContain('2px')
    // Only the dashed part carries the dash: the series group does not.
    const html = chartToString(
      {
        ...base,
        data: {
          labels: base.data.labels,
          series: [{ name: 'S', values: [1, 2, 3, 4], dashFrom: 'Feb', dash: 2 }],
        },
      },
      size,
    )
    expect(html.match(/--tc-series-dash/g)).toHaveLength(1)
  })

  test('a label that is not on the axis, or at its ends, leaves the line whole', () => {
    for (const label of ['May', 'Jan', 'Apr', null, {}]) {
      expect(findByClass(dashed(label), 'tc-line')).toHaveLength(1)
    }
  })
})

describe('series.threshold', () => {
  const html = (threshold: unknown, options: Partial<ChartConfig<LineOptions>> = {}) =>
    chartToString(
      {
        ...base,
        ...options,
        data: {
          labels: base.data.labels,
          series: [{ name: 'S', values: [-10, 30, 20, 40], threshold } as never],
        },
      },
      size,
    )

  test('draws the series twice, clipped above and below the value', () => {
    const out = html(0, { points: 'all' })
    expect(out.match(/<clipPath id="t-(above|below)-0"/g)).toHaveLength(2)
    expect(out).toContain('clip-path="url(#t-above-0)"')
    expect(out).toContain('<g class="tc-threshold-below" clip-path="url(#t-below-0)">')
    // The line and its dots, in both copies.
    expect(out.match(/class="tc-line"/g)).toHaveLength(2)
    expect(out.match(/<g class="tc-points">/g)).toHaveLength(2)
  })

  test('the two clips meet at the value', () => {
    const out = html(0)
    const rect = (side: string) =>
      out
        .match(new RegExp(`id="t-${side}-0"><rect ([^>]+)>`))?.[1]
        ?.match(/[a-z]+="[^"]+"/g)
        ?.reduce<Record<string, number>>((attrs, pair) => {
          const [name, value] = pair.split('=')
          attrs[name as string] = Number(value?.slice(1, -1))
          return attrs
        }, {}) ?? {}
    const above = rect('above')
    const below = rect('below')
    expect((above.y ?? 0) + (above.height ?? 0)).toBeCloseTo(below.y ?? Number.NaN, 6)
  })

  test('fills areas on both sides too, and takes a custom color', () => {
    const out = html({ value: 25, color: '#d63939' }, { area: true })
    expect(out.match(/class="tc-area tc-area-gradient"/g)).toHaveLength(2)
    expect(out).toContain('style="--tc-series-color:#d63939"')
  })

  test('values below it wear its color in the hit (hover dot, tooltip)', () => {
    const hit = (threshold: unknown) =>
      renderChart(
        {
          ...base,
          data: {
            labels: base.data.labels,
            series: [
              { name: 'S', values: [-10, 30, 20, 40], threshold, color: '#123456' } as never,
            ],
          },
        },
        size,
        't',
      ).interaction?.hitIndex(0)
    expect(hit(0)?.items[0]?.color).toBe('var(--tc-negative-color, var(--tc-color-8))')
    expect(hit({ value: 0, color: '#d63939' })?.items[0]?.color).toBe('#d63939')
    // Above it, the series keeps its own color.
    expect(hit(-20)?.items[0]?.color).toBe('#123456')
  })

  test('ignores a threshold that is not a finite number', () => {
    for (const threshold of [Number.NaN, '5', null, { value: Number.POSITIVE_INFINITY }]) {
      const out = html(threshold)
      expect(out).not.toContain('tc-threshold-below')
      expect(out.match(/class="tc-line"/g)).toHaveLength(1)
    }
  })
})

describe('dots and the line drawing in', () => {
  test('each dot waits for the line to reach it (--tc-at along the plot)', () => {
    const at = (rtl: boolean) =>
      findByClass(buildChart({ ...base, points: 'all', rtl }, size, 't'), 'tc-point')
        .slice(0, 4)
        .map((p) => String(p.attrs.style))
    expect(at(false)).toEqual(['--tc-at:0', '--tc-at:0.33', '--tc-at:0.67', '--tc-at:1'])
    // A right-to-left chart draws in from the right.
    expect(at(true)).toEqual(['--tc-at:0', '--tc-at:0.33', '--tc-at:0.67', '--tc-at:1'])
  })
})

describe("points: 'pulse'", () => {
  test('draws the last dot and a ring under the lines, outside the plot clip', () => {
    const node = buildChart({ ...base, points: 'pulse' }, size, 't')
    const pulses = findByClass(node, 'tc-pulse')
    expect(pulses).toHaveLength(2)
    // Costs ends with a gap (null) before its last value: the ring sits on that value.
    const dots = findByClass(node, 'tc-point')
    expect(dots.map((d) => [d.attrs.cx, d.attrs.cy])).toEqual(
      pulses.map((p) => [p.attrs.cx, p.attrs.cy]),
    )
    const html = chartToString({ ...base, points: 'pulse' }, size)
    expect(html.indexOf('tc-pulses')).toBeLessThan(html.indexOf('tc-series-list'))
    expect(chartToString({ ...base, points: 'last' }, size)).not.toContain('tc-pulse')
  })

  test('takes the threshold color when the line ends below it', () => {
    const html = chartToString(
      {
        ...base,
        points: 'pulse',
        data: {
          labels: base.data.labels,
          series: [{ name: 'S', values: [5, 3, 2, -1], threshold: { value: 0, color: '#d63939' } }],
        },
      },
      size,
    )
    expect(html).toMatch(/style="--tc-series-color:#d63939"[^>]*><circle class="tc-pulse"/)
  })
})

describe('glow', () => {
  test('draws a blurred copy under each line, with a filter over the plot', () => {
    const html = chartToString({ ...base, glow: true }, size)
    expect(html.match(/class="tc-line-glow"/g)).toHaveLength(2)
    expect(html).toMatch(/<filter id="t-glow" filterUnits="userSpaceOnUse"/)
    expect(html).toContain('<feGaussianBlur stdDeviation="4"')
    // The glow and the line share the path; the glow comes first, under it.
    const glow = html.match(/class="tc-line-glow" d="([^"]+)"/)?.[1]
    expect(html.indexOf('tc-line-glow')).toBeLessThan(html.indexOf('class="tc-line"'))
    expect(html).toContain(`class="tc-line" d="${glow}"`)
    expect(chartToString(base, size)).not.toContain('glow')
  })
})

describe('forecast area', () => {
  const data = {
    labels: ['Jan', 'Feb', 'Mar', 'Apr'],
    series: [{ name: 'Sales', values: [10, 30, 20, 40], dashFrom: 'Mar' }],
  }

  test('past dashFrom the area is drawn again, hatched, on the dashed side', () => {
    const node = render({ data, area: true })
    const areas = findByClass(node, 'tc-area')
    expect(areas.map((a) => a.attrs['clip-path'])).toEqual(['url(#t-solid-0)', 'url(#t-dashed-0)'])
    expect(areas[0]?.attrs.d).toBe(areas[1]?.attrs.d)
    const [forecast] = findByClass(node, 'tc-area-forecast')
    expect(forecast?.attrs.mask).toBe('url(#t-hatch)')
    expect(forecast?.children).toEqual([areas[1]])
    const html = chartToString({ ...base, data, area: true }, size)
    expect(html).toContain('<mask id="t-hatch" maskUnits="userSpaceOnUse"')
    expect(html).toContain('<pattern id="t-hatch-stripes"')
    // No forecast, no hatch.
    expect(chartToString({ ...base, area: true }, size)).not.toContain('t-hatch')
    expect(chartToString({ ...base, data }, size)).not.toContain('t-hatch')
  })

  test('without dashFrom an area stays one path', () => {
    const areas = findByClass(render({ area: true }), 'tc-area')
    expect(areas).toHaveLength(2)
    expect(areas.every((a) => a.attrs['clip-path'] === undefined)).toBe(true)
  })
})

describe("entrance: 'draw'", () => {
  test('traces each line its length long, instead of revealing the plot', () => {
    const node = render({ entrance: 'draw' })
    const [list] = findByClass(node, 'tc-series-list')
    expect(list?.attrs.class).toBe('tc-series-list tc-draw')
    const lines = findByClass(node, 'tc-line-draw')
    expect(lines).toHaveLength(2)
    const length = (style: unknown) => Number(/--tc-length:(\d+)px/.exec(String(style))?.[1])
    // Sales crosses the whole plot; Costs skips its gap, so it is shorter.
    const [sales, costs] = lines.map((l) => length(l.attrs.style))
    expect(sales).toBeGreaterThan(300)
    expect(costs).toBeLessThan(sales as number)
    expect(findByClass(render(), 'tc-line-draw')).toHaveLength(0)
    expect(findByClass(render(), 'tc-series-list')[0]?.attrs.class).toBe('tc-series-list')
  })

  test('a dashed forecast waits for the pen: its --tc-at is where it starts', () => {
    const node = render({
      entrance: 'draw',
      data: {
        labels: ['Jan', 'Feb', 'Mar', 'Apr'],
        series: [{ name: 'Sales', values: [10, 30, 20, 40], dashFrom: 'Mar' }],
      },
    })
    const [dashed] = findByClass(node, 'tc-line-dashed')
    expect(String(dashed?.attrs.style)).toMatch(/--tc-at:0\.6\d/)
    expect(findByClass(node, 'tc-line-draw')).toHaveLength(1)
  })
})
