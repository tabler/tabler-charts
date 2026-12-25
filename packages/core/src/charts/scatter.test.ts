import '../log.ts'
import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, chartToString } from '../chart.ts'
import type { Interaction } from '../interaction.ts'
import { chartInteraction, findByClass, highlightOf, tableOf } from '../test-utils.ts'
import { type ScatterOptions, scatter } from './scatter.ts'

const size = { width: 400, height: 240 }
const data = {
  series: [
    {
      name: 'North',
      points: [
        { x: 10, y: 20, label: 'Oslo' },
        { x: 40, y: 80 },
        { x: 25, y: 50 },
      ],
    },
    {
      name: 'South',
      points: [
        { x: 30, y: 10 },
        { x: 70, y: 60, label: 'Rome' },
      ],
      color: '#f00',
    },
  ],
}
const base: ChartConfig<ScatterOptions> = { type: scatter, data, id: 's', locale: 'en-US' }

const render = (config: Partial<ChartConfig<ScatterOptions>> = {}) =>
  buildChart({ ...base, ...config }, size, 's')

const interactionOf = (config: Partial<ChartConfig<ScatterOptions>> = {}): Interaction =>
  chartInteraction({ ...base, ...config }, size, 's')

/** Every point as a circle: bubbles are circles, plain dots arcs in one path per series. */
const circles = (node: ReturnType<typeof render>) =>
  findByClass(node, 'tc-point').flatMap((c) => {
    if (c.tag === 'circle') return [c.attrs as { cx: number; cy: number; r: number }]
    return [...String(c.attrs.d).matchAll(/M(-?[\d.]+),(-?[\d.]+)a([\d.]+)/g)].map((m) => {
      const r = Number(m[3])
      return { cx: Number(m[1]) + r, cy: Number(m[2]), r }
    })
  })

describe('scatter', () => {
  test('draws the plain points of each keyed series group as one path', () => {
    const node = render()
    expect(findByClass(node, 'tc-series').map((g) => g.key)).toEqual(['North', 'South'])
    const dots = findByClass(node, 'tc-dots')
    expect(dots.map((d) => d.tag)).toEqual(['path', 'path'])
    expect(circles(node)).toHaveLength(5)
    expect(circles(node)[0]?.r).toBe(4)
    expect(node.attrs.class).toBe('tc-chart tc-chart-scatter')
  })

  test('new data with as many points keeps the path commands, so it morphs', () => {
    const commands = (node: ReturnType<typeof render>) =>
      findByClass(node, 'tc-dots').map((d) => String(d.attrs.d).replace(/[^MaA]/g, ''))
    const moved = {
      series: data.series.map((s) => ({ ...s, points: s.points.map((p) => ({ x: p.y, y: p.x })) })),
    }
    expect(commands(render({ data: moved }))).toEqual(commands(render()))
  })

  test('maps both axes linearly', () => {
    const [a, b, c] = circles(render())
    if (!a || !b || !c) throw new Error('missing points')
    // x: 10 < 25 < 40, y: 20 < 50 < 80 (up is smaller y)
    expect(a.cx).toBeLessThan(c.cx)
    expect(c.cx).toBeLessThan(b.cx)
    expect(a.cy).toBeGreaterThan(c.cy)
    expect(c.cy).toBeGreaterThan(b.cy)
    // Collinear points stay collinear.
    expect((c.cx - a.cx) / (b.cx - a.cx)).toBeCloseTo(0.5)
    expect((c.cy - a.cy) / (b.cy - a.cy)).toBeCloseTo(0.5)
  })

  test('labels both axes and keeps points inside the chart', () => {
    const node = render()
    expect(findByClass(node, 'tc-axis-left')).toHaveLength(1)
    expect(findByClass(node, 'tc-axis-bottom')).toHaveLength(1)
    for (const { cx, cy, r } of circles(node)) {
      expect(cx - r).toBeGreaterThanOrEqual(0)
      expect(cx + r).toBeLessThanOrEqual(size.width)
      expect(cy - r).toBeGreaterThanOrEqual(0)
      expect(cy + r).toBeLessThanOrEqual(size.height)
    }
  })

  test('sizes bubbles by area', () => {
    const node = render({
      data: {
        series: [
          {
            name: 'B',
            points: [
              { x: 1, y: 1, size: 100 },
              { x: 2, y: 2, size: 25 },
            ],
          },
        ],
      },
      size: { min: 0, max: 20 },
    })
    const [big, small] = circles(node)
    expect(big?.r).toBe(20)
    // A quarter of the size is half the radius (a quarter of the area).
    expect(small?.r).toBe(10)
    expect(findByClass(node, 'tc-bubble')).toHaveLength(2)
  })

  test('hits the nearest point within reach and reports both values', () => {
    const [oslo] = circles(render())
    if (!oslo) throw new Error('missing')
    const hit = interactionOf().hitTest(oslo.cx + 3, oslo.cy - 2)
    expect(hit?.title).toBe('Oslo')
    expect(hit?.items[0]).toMatchObject({ name: 'North', text: '10, 20' })
    expect(highlightOf(hit, 'halo')?.d).toMatch(/^M/)
    expect(interactionOf().hitTest(oslo.cx + 60, oslo.cy + 60)).toBeNull()
  })

  test('walks points in x order for the keyboard and skips hidden series', () => {
    const all = interactionOf()
    expect(all.count).toBe(5)
    expect([0, 1, 2, 3, 4].map((i) => all.hitIndex(i)?.items[0]?.text)).toEqual([
      '10, 20',
      '25, 50',
      '30, 10',
      '40, 80',
      '70, 60',
    ])
    const onlySouth = interactionOf({
      data: { series: [{ ...data.series[0], hidden: true } as never, data.series[1] as never] },
    })
    expect(onlySouth.count).toBe(2)
  })

  test('a point that names no category takes no part: not in the sizes or the table', () => {
    const points = [
      { x: 'a', y: 1, size: 10 },
      { x: 'b', y: 2, size: 5 },
    ]
    const stray = { x: 'zzz', y: 3, size: 1000, label: 'Stray' }
    const config = (list: object[]) => ({
      ...base,
      data: { labels: ['a', 'b'], series: [{ name: 'S', points: list }] } as ScatterOptions['data'],
    })
    expect(circles(render(config([stray, ...points])))).toEqual(circles(render(config(points))))
    expect(tableOf(config([stray, ...points]), 100)).toEqual(tableOf(config(points), 100))
    expect(tableOf(config([stray, ...points]), 100)).toMatchObject({
      columns: ['', 'x', 'y', 'Size'],
      total: 2,
    })
  })

  test('a point with no place on a log axis is in the table, not in the sizes', () => {
    const points = [
      { x: 1, y: 10, size: 10 },
      { x: 2, y: 0, size: 1000 },
    ]
    const config = {
      ...base,
      data: { series: [{ name: 'S', points }] },
      y: { scale: 'log' as const },
    }
    const drawn = circles(render(config))
    expect(drawn).toHaveLength(1)
    expect(drawn[0]?.r).toBe(24)
    expect(tableOf(config, 100)?.rows.map((row) => row[2])).toEqual(['10', '0'])
  })

  test('describes the points as a table', () => {
    const table = tableOf(base, 100)
    expect(table?.columns).toEqual(['', 'Label', 'x', 'y'])
    expect(table?.rows[0]).toEqual(['North', 'Oslo', '10', '20'])
    expect(table?.rows).toHaveLength(5)
  })

  test('handles empty and non-finite data', () => {
    expect(() => chartToString({ ...base, data: { series: [] } }, size)).not.toThrow()
    const node = render({
      data: {
        series: [
          {
            name: 'A',
            points: [
              { x: Number.NaN, y: 1 },
              { x: 1, y: 1 },
            ],
          },
        ],
      },
    })
    expect(circles(node)).toHaveLength(1)
  })

  test('treats invalid sizes as no size and skips non-positive values on log axes', () => {
    const node = render({
      data: {
        series: [
          {
            name: 'S',
            points: [
              { x: 1, y: 1, size: Number.NaN },
              { x: 0, y: 2 },
              { x: 5, y: -1 },
            ],
          },
        ],
      },
      x: { scale: 'log' },
      y: { scale: 'log' },
    })
    expect(circles(node)).toHaveLength(1)
    expect(findByClass(node, 'tc-bubble')).toHaveLength(0)
    const hit = interactionOf({
      data: { series: [{ name: 'S', points: [{ x: 1, y: 1, size: Number.NaN }] }] },
    }).hitIndex(0)
    expect(hit?.items[0]?.text).toBe('1, 1')
  })

  test('log axes place points and ticks by magnitude', () => {
    const points = [1, 10, 100, 1000].map((v) => ({ x: v, y: v }))
    const config = {
      data: { series: [{ name: 'S', points }] },
      x: { scale: 'log' },
      y: { scale: 'log' },
    } as const
    const labels = (axis: string) =>
      findByClass(findByClass(render(config), axis)[0] as never, 'tc-tick-label').map((t) =>
        t.children.join(''),
      )
    expect(labels('tc-axis-left')).toEqual(['1', '10', '100', '1,000'])
    // The wider axis has 1, 2 and 5 of each decade, thinned so that no two labels touch.
    expect(labels('tc-axis-bottom')).toEqual(['1', '5', '20', '100', '1,000'])
    // Each decade takes the same room on both axes.
    const hits = [0, 1, 2, 3].map((i) => interactionOf(config).hitIndex(i)?.items[0])
    const steps = (key: 'x' | 'y') =>
      hits.slice(1).map((hit, i) => Math.round((hit?.[key] ?? 0) - (hits[i]?.[key] ?? 0)))
    expect(new Set(steps('x')).size).toBe(1)
    expect(new Set(steps('y')).size).toBe(1)
  })

  describe('over categories', () => {
    const months = {
      labels: ['Jan', 'Feb', 'Mar'],
      series: [
        {
          name: 'Home',
          points: [
            { x: 'Jan', y: 320 },
            { x: 'Jan', y: 410 },
            { x: 'Mar', y: 280 },
          ],
        },
        { name: 'Checkout', points: [{ x: 'Feb', y: 510 }] },
      ],
    }
    const bottom = (config: Partial<ChartConfig<ScatterOptions>>) =>
      findByClass(findByClass(render(config), 'tc-axis-bottom')[0] as never, 'tc-tick-label').map(
        (t) => t.children.join(''),
      )
    const xs = (config: Partial<ChartConfig<ScatterOptions>>) =>
      [0, 1, 2, 3].map((i) => interactionOf(config).hitIndex(i)?.x ?? Number.NaN)

    test('the x axis names the labels, and points stand in the middle of theirs', () => {
      expect(bottom({ data: months })).toEqual(['Jan', 'Feb', 'Mar'])
      const [jan, jan2, feb, mar] = xs({ data: months })
      expect(jan2).toBe(jan)
      // Equal bands, in the order of the labels.
      expect((feb as number) - (jan as number)).toBeCloseTo((mar as number) - (feb as number))
      expect(feb as number).toBeGreaterThan(jan as number)
      // The ticks stand where the points do.
      const ticks = findByClass(render({ data: months, x: { grid: true } }), 'tc-grid-x')
      expect(ticks).toHaveLength(1)
    })

    test('the tooltip and the table name the category', () => {
      const interaction = interactionOf({ data: months })
      expect(interaction.count).toBe(4)
      expect(interaction.hitIndex(0)?.items[0]?.text).toBe('Jan, 320')
      expect(tableOf({ ...base, data: months })?.rows[3]).toEqual(['Checkout', 'Feb', '510'])
    })

    test('a point naming no label is left out; a number names a label by its digits', () => {
      const data = {
        labels: [2024, 2025],
        series: [
          {
            name: 'A',
            points: [
              { x: 2024, y: 1 },
              { x: '2025', y: 2 },
              { x: 2026, y: 3 },
            ],
          },
        ],
      }
      expect(bottom({ data })).toEqual(['2024', '2025'])
      expect(interactionOf({ data }).count).toBe(2)
    })

    test('text x values make the categories themselves, in order of appearance', () => {
      const data = {
        series: [
          {
            name: 'A',
            points: [
              { x: 'b', y: 1 },
              { x: 'a', y: 2 },
            ],
          },
          {
            name: 'B',
            points: [
              { x: 'a', y: 3 },
              { x: 'c', y: 4 },
            ],
          },
        ],
      }
      expect(bottom({ data })).toEqual(['b', 'a', 'c'])
      // Hiding a series keeps the axis.
      expect(bottom({ data, hidden: ['A'] } as never)).toEqual(['b', 'a', 'c'])
    })

    test('rtl runs the categories from the right', () => {
      // Points are walked from the left: the last category comes first.
      const texts = [0, 1, 2, 3].map(
        (i) => interactionOf({ data: months, rtl: true }).hitIndex(i)?.items[0]?.text,
      )
      expect(texts).toEqual(['Mar, 280', 'Feb, 510', 'Jan, 320', 'Jan, 410'])
    })

    test('no labels and no points draw an empty chart', () => {
      expect(() => chartToString({ ...base, data: { labels: [], series: [] } }, size)).not.toThrow()
      expect(() =>
        chartToString({ ...base, data: { labels: [], series: months.series } }, size),
      ).not.toThrow()
    })
  })

  test('a bubble on a larger one is hit, and the larger one around it', () => {
    const points = [
      { x: 5, y: 5, size: 100, label: 'large' },
      { x: 5.1, y: 5.1, size: 1, label: 'small' },
      { x: 0, y: 0, size: 1 },
      { x: 10, y: 10, size: 1 },
    ]
    for (const order of [points, [...points].reverse()]) {
      const interaction = interactionOf({ data: { series: [{ name: 'S', points: order }] } })
      const at = (label: string) =>
        [0, 1, 2, 3].map((i) => interaction.hitIndex(i)).find((hit) => hit?.label === label)
          ?.highlight as { x: number; y: number }
      const small = at('small')
      expect(interaction.hitTest(small.x, small.y)?.label).toBe('small')
      const large = at('large')
      expect(interaction.hitTest(large.x - 12, large.y + 12)?.label).toBe('large')
    }
  })

  test('a large dot is hit up to its edge', () => {
    const points = [0, 5, 10].map((x) => ({ x, y: x }))
    const interaction = interactionOf({ radius: 60, data: { series: [{ name: 'S', points }] } })
    const mark = interaction.hitIndex(1)?.highlight as { x: number; y: number }
    expect(interaction.hitTest(mark.x + 58, mark.y)).not.toBeNull()
  })

  describe('image points', () => {
    const flag = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E'
    const flags = {
      series: [
        {
          name: 'Countries',
          points: [
            { x: 10, y: 20, label: 'Norway', image: flag },
            { x: 40, y: 80, label: 'Italy', image: '/flags/it.svg' },
            { x: 25, y: 50, label: 'Chile' },
          ],
        },
      ],
    }

    test('a point with an image is drawn as the image, centred on it, not as a dot', () => {
      const node = render({ data: flags })
      const images = findByClass(node, 'tc-point-image')
      expect(images.map((i) => [i.tag, i.attrs.href])).toEqual([
        ['image', flag],
        ['image', '/flags/it.svg'],
      ])
      expect(images[0]?.attrs).toMatchObject({ width: 24, height: 24 })
      // The one point without an image stays in the path of dots.
      expect(circles(node)).toHaveLength(1)
      const hit = chartInteraction({ ...base, data: flags }, size, 's').hitIndex(0)
      const mark = hit?.highlight as { x: number; y: number }
      expect(hit?.title).toBe('Norway')
      expect(images[0]?.attrs).toMatchObject({ x: mark.x - 12, y: mark.y - 12 })
    })

    test('imageSize sets the square, and a size makes the image as large as its bubble', () => {
      const [image] = findByClass(render({ data: flags, imageSize: 40 }), 'tc-point-image')
      expect(image?.attrs).toMatchObject({ width: 40, height: 40 })
      const sized = {
        series: [
          {
            name: 'A',
            points: [
              { x: 1, y: 1, size: 100, image: flag },
              { x: 2, y: 2, size: 25 },
            ],
          },
        ],
      }
      const node = render({ data: sized, size: { min: 0, max: 20 } })
      expect(findByClass(node, 'tc-point-image')[0]?.attrs).toMatchObject({ width: 40, height: 40 })
      expect(findByClass(node, 'tc-bubble')).toHaveLength(1)
    })

    test('an image is hit up to its edge', () => {
      const interaction = interactionOf({ data: flags, imageSize: 80 })
      const mark = interaction.hitIndex(0)?.highlight as { x: number; y: number }
      expect(interaction.hitTest(mark.x + 62, mark.y)?.title).toBe('Norway')
    })

    test('only an image the page may load is kept: the point is a dot otherwise', () => {
      const urls = [
        'javascript:alert(1)',
        ' javascript:alert(1)',
        'java\nscript:alert(1)',
        'java\tscript:alert(1)',
        'j a v a s c r i p t:alert(1)',
        'data:text/html,<script>alert(1)</script>',
        'file:///etc/passwd',
        '',
        7,
      ]
      const points = urls.map((image, x) => ({ x, y: x, image }))
      const node = render({ data: { series: [{ name: 'A', points }] } as never })
      expect(findByClass(node, 'tc-point-image')).toHaveLength(0)
      expect(circles(node)).toHaveLength(urls.length)
      const safe = [
        'https://example.com/a.png',
        'HTTP://example.com/a.png',
        'blob:x',
        'a/b.svg',
        '//example.com/a.png',
        'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>',
      ]
      const kept = render({
        data: { series: [{ name: 'A', points: safe.map((image, x) => ({ x, y: x, image })) }] },
      })
      expect(findByClass(kept, 'tc-point-image').map((i) => i.attrs.href)).toEqual(safe)
    })
  })

  describe('point labels', () => {
    const texts = (node: ReturnType<typeof render>) =>
      findByClass(node, 'tc-point-label').map((t) => t.children[0])

    test('are written only when asked for, for the points that have a label', () => {
      expect(texts(render())).toEqual([])
      expect(texts(render({ pointLabels: true }))).toEqual(['Oslo', 'Rome'])
    })

    test('stand below their point, or above it at the bottom of the plot', () => {
      const points = [
        { x: 0, y: 0, label: 'low' },
        { x: 5, y: 5, label: 'middle' },
        { x: 10, y: 10 },
      ]
      const config = { pointLabels: true, data: { series: [{ name: 'S', points }] } }
      const interaction = interactionOf(config)
      const labels = findByClass(render(config), 'tc-point-label')
      const at = (i: number) => interaction.hitIndex(i)?.highlight as { x: number; y: number }
      // The first point is in the corner: its label goes above it, moved in from the edge.
      expect(Number(labels[0]?.attrs.x)).toBeGreaterThan(at(0).x)
      expect(Number(labels[0]?.attrs.y)).toBeLessThan(at(0).y)
      expect(labels[1]?.attrs.x).toBe(at(1).x)
      expect(Number(labels[1]?.attrs.y)).toBeGreaterThan(at(1).y)
    })

    test('a label that would cover a point or another label is left out', () => {
      // Nine points in a tight grid: there is no free place around the middle one.
      const points = [0, 1, 2].flatMap((i) =>
        [0, 1, 2].map((j) => ({ x: 50 + i * 0.2, y: 50 + j * 0.2, label: `p${i}${j}` })),
      )
      const node = render({
        pointLabels: true,
        radius: 8,
        x: { min: 0, max: 100 },
        y: { min: 0, max: 100 },
        data: { series: [{ name: 'S', points }] },
      })
      const labels = findByClass(node, 'tc-point-label')
      expect(texts(node)).not.toContain('p11')
      expect(labels.length).toBeGreaterThan(0)
      const boxes = labels.map((t) => ({ x: Number(t.attrs.x), y: Number(t.attrs.y) }))
      // No two labels share a line and a place on it.
      for (const [i, a] of boxes.entries())
        for (const b of boxes.slice(i + 1))
          expect(Math.abs(a.y - b.y) >= 14 || Math.abs(a.x - b.x) > 10).toBe(true)
    })

    test('hide with their series', () => {
      const node = render({
        pointLabels: true,
        data: { series: [{ ...data.series[0], hidden: true } as never, data.series[1] as never] },
      })
      expect(texts(node)).toEqual(['Rome'])
    })
  })

  describe('quadrants', () => {
    const lines = (node: ReturnType<typeof render>) =>
      String(findByClass(node, 'tc-quadrant-line')[0]?.attrs.d)
        .match(/-?[\d.]+/g)
        ?.map(Number) as number[]

    test('are not drawn unless asked for', () => {
      expect(findByClass(render(), 'tc-quadrants')).toHaveLength(0)
    })

    test('true crosses the plot in its middle', () => {
      const node = render({ quadrants: true })
      // M left,y H right M x,top V bottom
      const [left, cy, right, cx, top, bottom] = lines(node)
      expect(cx).toBeCloseTo(((left as number) + (right as number)) / 2, 1)
      expect(cy).toBeCloseTo(((top as number) + (bottom as number)) / 2, 1)
    })

    test('the name of a point lies on neither line', () => {
      const points = [
        { x: 0, y: 0 },
        { x: 30, y: 55, label: 'Near' },
        { x: 100, y: 100 },
      ]
      const config = { pointLabels: true, data: { series: [{ name: 'S', points }] } }
      const labelY = (node: ReturnType<typeof render>) =>
        Number(findByClass(node, 'tc-point-label')[0]?.attrs.y)
      const at = interactionOf(config).hitIndex(1)?.highlight as { x: number; y: number }
      // Under its point, the name would reach over the line across at 50.
      expect(labelY(render(config))).toBeGreaterThan(at.y)
      const split = render({ ...config, quadrants: { x: 70, y: 50 } })
      const [, cy] = lines(split)
      expect(cy).toBeGreaterThan(at.y)
      expect(labelY(split)).toBeLessThan(at.y)
    })

    test('the lines stand at their values, which the axes reach to', () => {
      const points = [
        { x: 10, y: 10, label: 'a' },
        { x: 20, y: 30, label: 'b' },
      ]
      const config = { quadrants: { x: 20, y: 80 }, data: { series: [{ name: 'S', points }] } }
      const interaction = interactionOf(config)
      const b = interaction.hitIndex(1)?.highlight as { x: number; y: number }
      const [, cy, , cx, top] = lines(render(config))
      expect(cx).toBeCloseTo(b.x, 1)
      // 80 is past every point: the axis grew to it, and the line is above them.
      expect(cy).toBeLessThan(b.y)
      expect(cy).toBeGreaterThanOrEqual(top as number)
    })

    test('labels the ends of the lines, the sides swapped with rtl', () => {
      const quadrants = { labels: { left: 'slow', right: 'fast', top: 'good', bottom: '' } }
      const ends = (rtl: boolean) =>
        findByClass(render({ quadrants, rtl }), 'tc-quadrant-label').map((t) => [
          t.children[0],
          t.attrs['text-anchor'],
        ])
      expect(ends(false)).toEqual([
        ['slow', 'start'],
        ['fast', 'end'],
        ['good', 'start'],
      ])
      expect(ends(true)).toEqual([
        ['fast', 'start'],
        ['slow', 'end'],
        ['good', 'start'],
      ])
    })

    test('a label is under the line across, beside the line down, and turns in at the edges', () => {
      const labels = { left: 'slow', top: 'good' }
      const at = (quadrants: ScatterOptions['quadrants']) => {
        const node = render({ quadrants, x: { min: 0, max: 100 }, y: { min: 0, max: 100 } })
        const [, cy, , cx] = lines(node)
        const [left, top] = findByClass(node, 'tc-quadrant-label').map((t) => t.attrs)
        return { cx: cx as number, cy: cy as number, left, top }
      }
      const middle = at({ labels })
      expect(Number(middle.left?.y)).toBeGreaterThan(middle.cy)
      expect(Number(middle.top?.x)).toBeGreaterThan(middle.cx)
      expect(middle.top?.['text-anchor']).toBe('start')
      // In the bottom right corner there is no room under the line, nor after it.
      const corner = at({ x: 100, y: 0, labels })
      expect(Number(corner.left?.y)).toBeLessThan(corner.cy)
      expect(Number(corner.top?.x)).toBeLessThan(corner.cx)
      expect(corner.top?.['text-anchor']).toBe('end')
    })

    test('values that are not numbers, or have no place on a log axis, leave the line in the middle', () => {
      for (const quadrants of [{ x: Number.NaN, y: 'a' }, { x: 0, y: -1 }, { labels: ['no'] }]) {
        const node = render({
          quadrants: quadrants as never,
          x: { scale: 'log' },
          y: { scale: 'log' },
        })
        const [left, cy, right, cx, top, bottom] = lines(node)
        expect(cx).toBeCloseTo(((left as number) + (right as number)) / 2, 1)
        expect(cy).toBeCloseTo(((top as number) + (bottom as number)) / 2, 1)
      }
    })

    test('a point label keeps clear of the label of a line', () => {
      // A point on the line down, at the top: the label of the line lies beside it.
      const points = [
        { x: 5, y: 10, label: 'top' },
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]
      const placed = (quadrants: ScatterOptions['quadrants']) => {
        const node = render({
          pointLabels: true,
          quadrants,
          data: { series: [{ name: 'S', points }] },
        })
        return { x: Number(findByClass(node, 'tc-point-label')[0]?.attrs.x), cx: lines(node)[3] }
      }
      // Under the point it would lie on the line down: it is after the line.
      const free = placed(true)
      expect(free.x).toBeGreaterThan(free.cx as number)
      // The label of the line is after the line: the name of the point moves before it.
      const beside = placed({ labels: { top: 'A long label of the line' } })
      expect(beside.x).toBeLessThan(beside.cx as number)
    })
  })

  test('finds the nearest of many points quickly', () => {
    const many = {
      series: [
        {
          name: 'Many',
          points: Array.from({ length: 20000 }, (_, i) => ({ x: i % 200, y: Math.floor(i / 200) })),
        },
      ],
    }
    const interaction = interactionOf({ data: many })
    const start = performance.now()
    for (let i = 0; i < 1000; i++) interaction.hitTest(200, 120)
    // 1000 lookups among 20k points stay well under a frame each.
    expect((performance.now() - start) / 1000).toBeLessThan(1)
  })
})
