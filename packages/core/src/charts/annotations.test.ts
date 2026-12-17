import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig } from '../chart.ts'
import '../annotations.ts'
import '../time.ts'
import { estimateTextWidth } from '../layout.ts'
import { renderToString } from '../render/string.ts'
import { findByClass, gridLineOffset } from '../test-utils.ts'
import type { VNode } from '../vnode.ts'
import type { Annotation } from './annotations.ts'
import { bar } from './bar.ts'
import { candlestick } from './candlestick.ts'
import { line } from './line.ts'

const size = { width: 400, height: 200 }
const data = {
  labels: ['Q1', 'Q2', 'Q3', 'Q4'],
  series: [{ name: 'A', values: [10, 30, 20, 40] }],
}

const render = (config: Partial<ChartConfig<object>> & { annotations: Annotation[] }) =>
  buildChart(
    { type: line, data, id: 'a', locale: 'en-US', ...config } as ChartConfig<object>,
    size,
    'a',
  )

const num = (v: unknown) => Number(v)
const lines = (node: VNode) => findByClass(node, 'tc-annotation-line')
const labels = (node: VNode) =>
  findByClass(node, 'tc-annotation-label').map((t) => t.children.join(''))
/** The value of the topmost y axis tick. */
const topTick = (node: VNode) =>
  Math.max(
    ...findByClass(findByClass(node, 'tc-axis-y')[0] ?? node, 'tc-tick-label')
      .map((t) => Number(t.children.join('')))
      .filter(Number.isFinite),
  )

describe('annotations', () => {
  test('a value line spans the plot area, with its label', () => {
    const node = render({ annotations: [{ y: 25, label: 'Target' }] })
    const [l] = lines(node)
    expect(l?.attrs.y1).toBe(l?.attrs.y2)
    expect(num(l?.attrs.x2)).toBeGreaterThan(num(l?.attrs.x1))
    expect(labels(node)).toEqual(['Target'])
    // 25 sits exactly halfway between the 20 and 30 grid lines.
    const grid = (v: number) =>
      gridLineOffset(findByClass(node, 'tc-grid-line').find((g) => g.key === v))
    expect(num(l?.attrs.y1)).toBeCloseTo((grid(20) + grid(30)) / 2, 1)
  })

  test('the value axis grows to include a target above the data', () => {
    expect(topTick(render({ annotations: [] }))).toBe(40)
    expect(topTick(render({ annotations: [{ y: 70, label: 'Goal' }] }))).toBeGreaterThanOrEqual(70)
    expect(topTick(render({ annotations: [{ y: [50, 80] }] }))).toBeGreaterThanOrEqual(80)
  })

  test('bands go under the series, lines and labels above them and under the axes', () => {
    const node = render({
      annotations: [{ y: [15, 25], label: 'Normal' }, { y: 35 }],
    })
    // The layers are direct children of the svg, in drawing order.
    const top = node.children
      .filter((c): c is VNode => typeof c !== 'string')
      .map((c) => String(c.attrs.class).split(' ')[0])
    const notes = top.flatMap((cls, i) => (cls === 'tc-annotations' ? [i] : []))
    const series = top.indexOf('tc-series-list')
    const firstAxis = top.indexOf('tc-axis')
    expect(notes).toHaveLength(2)
    expect(notes[0]).toBeLessThan(series)
    expect(notes[1]).toBeGreaterThan(series)
    expect(notes[1]).toBeLessThan(firstAxis)
    expect(findByClass(node, 'tc-annotation-band')).toHaveLength(1)
    expect(labels(node)).toEqual(['Normal'])
  })

  test('a category line marks the band center on bars, the point on lines', () => {
    const onBar = render({ type: bar, annotations: [{ x: 'Q2', label: 'Launch' }] } as never)
    const bars = findByClass(onBar, 'tc-bar')
    expect(bars).toHaveLength(4)
    const [l] = lines(onBar)
    expect(l?.attrs.x1).toBe(l?.attrs.x2)
    const onLine = render({ annotations: [{ x: 'Q1' }, { x: 'Q4' }] })
    const [first, last] = lines(onLine)
    expect(num(first?.attrs.x1)).toBeLessThan(num(last?.attrs.x1))
    // Unknown categories are skipped.
    expect(lines(render({ annotations: [{ x: 'Q9' }] }))).toHaveLength(0)
  })

  test('the label of a line across the bars stands above the plot, which makes room for it', () => {
    const config = { type: bar, orientation: 'horizontal' } as const
    const plain = render({ ...config, annotations: [{ y: 25 }] } as never)
    const node = render({ ...config, annotations: [{ y: 25, label: 'Avg' }] } as never)
    const top = (n: VNode) => num(lines(n)[0]?.attrs.y1)
    expect(top(node)).toBeGreaterThan(top(plain))
    const label = findByClass(node, 'tc-annotation-label')[0]
    expect(num(label?.attrs.y)).toBeLessThan(top(node))
    // Centered on the line.
    const w = estimateTextWidth('Avg', 12 * 0.92)
    expect(num(label?.attrs.x) + w / 2).toBeCloseTo(num(lines(node)[0]?.attrs.x1), 0)
    // A category line on vertical bars too; a label at the start stays inside.
    const event = render({ type: bar, annotations: [{ x: 'Q2', label: 'Launch' }] } as never)
    expect(num(findByClass(event, 'tc-annotation-label')[0]?.attrs.y)).toBeLessThan(
      num(lines(event)[0]?.attrs.y1),
    )
    const start = render({
      type: bar,
      annotations: [{ x: 'Q2', label: 'L', position: 'start' }],
    } as never)
    expect(num(findByClass(start, 'tc-annotation-label')[0]?.attrs.y)).toBeGreaterThan(
      num(lines(start)[0]?.attrs.y1),
    )
  })

  test('a category band covers whole bands, from the first to the last', () => {
    const node = render({ type: bar, annotations: [{ x: ['Q2', 'Q3'], label: 'Promo' }] } as never)
    const d = String(findByClass(node, 'tc-annotation-band')[0]?.attrs.d)
    const [x0, , x1] = d.match(/[\d.]+/g)?.map(Number) ?? []
    const bars = findByClass(node, 'tc-bar')
    const left = (i: number) => Number(String(bars[i]?.attrs.d).match(/^M([\d.]+)/)?.[1])
    expect(x0).toBeLessThanOrEqual(left(1))
    expect(x1).toBeGreaterThan(left(2))
    expect(labels(node)).toEqual(['Promo'])
  })

  test('dates on a time axis, between the labels', () => {
    const days = [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 3), Date.UTC(2026, 0, 5)]
    const node = render({
      data: { labels: days, series: [{ name: 'A', values: [1, 2, 3] }] },
      x: { type: 'time', utc: true },
      annotations: [
        { x: new Date(Date.UTC(2026, 0, 2)), label: 'Deploy' },
        { x: days[0] as number },
      ],
    } as never)
    const [deploy, first] = lines(node)
    expect(num(deploy?.attrs.x1)).toBeGreaterThan(num(first?.attrs.x1))
  })

  test('skips annotations outside a fixed axis range', () => {
    const node = render({
      y: { max: 50 },
      annotations: [{ y: 90, label: 'Off the chart' }],
    } as never)
    expect(topTick(node)).toBe(50)
    expect(lines(node)).toHaveLength(0)
    expect(labels(node)).toEqual([])
  })

  test('labels keep clear of other annotation lines, and of each other', () => {
    const node = render({
      annotations: [
        { y: 39, label: 'Target' },
        { x: 'Q2', label: 'Launch' },
        { x: 'Q2', label: 'Also launch' },
      ],
    })
    const target = Number(lines(node)[0]?.attrs.y1)
    // [left, top, right, bottom] of each label, as the layout estimates them.
    const boxes = findByClass(node, 'tc-annotation-label').map((t) => {
      const x = Number(t.attrs.x)
      const y = Number(t.attrs.y)
      return [x, y - 12, x + estimateTextWidth(String(t.children[0]), 12 * 0.92), y + 3]
    })
    const [, launch, also] = boxes as number[][]
    // Neither event label sits on the target line…
    for (const [, top, , bottom] of [launch, also] as number[][]) {
      expect(target < (top as number) || target > (bottom as number)).toBe(true)
    }
    // …and they do not cover each other.
    const [l1 = 0, t1 = 0, r1 = 0, b1 = 0] = launch as number[]
    const [l2 = 0, t2 = 0, r2 = 0, b2 = 0] = also as number[]
    expect(r1 <= l2 || r2 <= l1 || b1 <= t2 || b2 <= t1).toBe(true)
  })

  test('colors, classes and keys', () => {
    const node = render({
      annotations: [{ y: 20, color: '#d63939', class: 'is-limit', id: 'limit' }],
    })
    const group = findByClass(node, 'tc-annotation')[0]
    expect(group?.key).toBe('limit')
    expect(group?.attrs.class).toBe('tc-annotation tc-annotation-y is-limit')
    expect(group?.attrs.style).toBe('--tc-annotation-color:#d63939')
  })

  test('horizontal bars turn a value line vertical', () => {
    const node = render({
      type: bar,
      orientation: 'horizontal',
      annotations: [{ y: 25, label: 'Target' }, { x: 'Q2' }],
    } as never)
    const [value, category] = lines(node)
    expect(value?.attrs.x1).toBe(value?.attrs.x2)
    expect(category?.attrs.y1).toBe(category?.attrs.y2)
  })

  test('candlesticks take annotations too', () => {
    const node = buildChart(
      {
        type: candlestick,
        data: [
          { x: 'a', open: 1, high: 3, low: 0.5, close: 2 },
          { x: 'b', open: 2, high: 4, low: 1, close: 3 },
        ],
        annotations: [{ y: 5, label: 'Target' }],
        id: 'c',
        locale: 'en-US',
      } as ChartConfig<object>,
      size,
      'c',
    )
    expect(lines(node)).toHaveLength(1)
    expect(topTick(node)).toBeGreaterThanOrEqual(5)
  })
})

describe('point annotations', () => {
  const dots = (node: VNode) => findByClass(node, 'tc-annotation-dot')

  test('a single x and y is a dot at that category and value, with its label', () => {
    const node = render({ annotations: [{ x: 'Q2', y: 30, label: 'Peak' }] })
    const [dot] = dots(node)
    const d = String(findByClass(node, 'tc-line')[0]?.attrs.d)
    // The dot sits on the line's second point.
    expect(d).toContain(`${dot?.attrs.cx},${dot?.attrs.cy}`)
    expect(lines(node)).toHaveLength(0)
    expect(labels(node)).toEqual(['Peak'])
    expect(findByClass(node, 'tc-annotation-point')).toHaveLength(1)
  })

  test('its value is part of the value axis', () => {
    expect(topTick(render({ annotations: [{ x: 'Q2', y: 95 }] }))).toBeGreaterThanOrEqual(95)
  })

  test('a point off the axes is left out; ranges are still bands', () => {
    expect(dots(render({ annotations: [{ x: 'Q9', y: 30 }] }))).toHaveLength(0)
    const node = render({ annotations: [{ x: ['Q1', 'Q2'], y: 30 }] })
    expect(dots(node)).toHaveLength(0)
  })

  test('labels of two points do not cover each other', () => {
    const node = render({
      annotations: [
        { x: 'Q2', y: 30, label: 'First label' },
        { x: 'Q2', y: 29, label: 'Second label' },
      ],
    })
    const [a, b] = findByClass(node, 'tc-annotation-label')
    const apart =
      Math.abs(num(a?.attrs.y) - num(b?.attrs.y)) >= 12 ||
      Math.abs(num(a?.attrs.x) - num(b?.attrs.x)) >= estimateTextWidth('First label', 11)
    expect(apart).toBe(true)
  })

  test('a label with no room in the plot is left out, its dot is not', () => {
    const node = buildChart(
      {
        type: line,
        data,
        id: 'a',
        locale: 'en-US',
        annotations: [
          { x: 'Q2', y: 30, label: 'A label far wider than this little plot' },
          { x: 'Q3', y: 20, label: 'Another label far wider than the plot' },
        ],
      } as ChartConfig<object>,
      { width: 120, height: 100 },
      'a',
    )
    expect(dots(node)).toHaveLength(2)
    expect(labels(node)).toEqual([])
  })

  test('dash sets the dashes of the line, safely', () => {
    const html = renderToString(
      render({
        annotations: [
          { y: 25, dash: 0 },
          { y: 30, dash: '6 2' },
          { y: 35, dash: '1;stroke:red' },
        ],
      }),
    )
    expect(html).toContain('--tc-annotation-dash:0px')
    expect(html).toContain('--tc-annotation-dash:6 2')
    expect(html).not.toContain('stroke:red')
  })

  test('labelBackground draws a box behind the label, around its text', () => {
    expect(
      findByClass(render({ annotations: [{ y: 25, label: 'SLA' }] }), 'tc-annotation-label-bg'),
    ).toHaveLength(0)
    const node = render({
      annotations: [
        { y: 25, label: 'SLA 99.9%', labelBackground: true },
        { x: 'Q2', y: 30, label: 'Peak', labelBackground: true },
        { y: [10, 20], label: 'Range', labelBackground: true },
      ],
    })
    const boxes = findByClass(node, 'tc-annotation-label-bg')
    const texts = findByClass(node, 'tc-annotation-label')
    expect(boxes).toHaveLength(3)
    boxes.forEach((box, i) => {
      const text = texts[i] as VNode
      expect(num(box.attrs.x)).toBeLessThan(num(text.attrs.x))
      expect(num(box.attrs.y)).toBeLessThan(num(text.attrs.y))
      expect(num(box.attrs.y) + num(box.attrs.height)).toBeGreaterThan(num(text.attrs.y))
      expect(num(box.attrs.width)).toBeGreaterThan(
        estimateTextWidth(text.children.join(''), 12 * 0.92),
      )
    })
  })

  test('a stem runs from the point down to the category axis', () => {
    const node = render({ annotations: [{ x: 'Q2', y: 30, stem: true }] })
    const [dot] = dots(node)
    const [stem] = findByClass(node, 'tc-annotation-stem')
    expect(stem?.attrs.x1).toBe(dot?.attrs.cx)
    expect(stem?.attrs.x2).toBe(dot?.attrs.cx)
    expect(stem?.attrs.y1).toBe(dot?.attrs.cy)
    // It ends at the bottom of the plot, on the lowest grid line.
    const bottom = Math.max(...findByClass(node, 'tc-grid-line').map(gridLineOffset))
    expect(num(stem?.attrs.y2)).toBeCloseTo(bottom, 0)
    expect(findByClass(node, 'tc-annotation-marker')).toHaveLength(1)
  })

  test('a stem on horizontal bars runs to the left edge', () => {
    const node = render({
      type: bar,
      orientation: 'horizontal',
      annotations: [{ x: 'Q2', y: 30, stem: true }],
    } as never)
    const [dot] = dots(node)
    const [stem] = findByClass(node, 'tc-annotation-stem')
    expect(stem?.attrs.y1).toBe(dot?.attrs.cy)
    expect(stem?.attrs.x2).toBe(dot?.attrs.cx)
    expect(num(stem?.attrs.x1)).toBeLessThan(num(dot?.attrs.cx))
  })

  test('a stem on right-to-left horizontal bars runs to the axis on the right', () => {
    const node = render({
      type: bar,
      orientation: 'horizontal',
      rtl: true,
      annotations: [{ x: 'Q2', y: 30, stem: true }],
    } as never)
    const [dot] = dots(node)
    const [stem] = findByClass(node, 'tc-annotation-stem')
    expect(stem?.attrs.x2).toBe(dot?.attrs.cx)
    expect(num(stem?.attrs.x1)).toBeGreaterThan(num(dot?.attrs.cx))
  })

  test('a badge is a pill above the point, around its label and status dot', () => {
    const node = render({ annotations: [{ x: 'Q2', y: 20, label: 'Schema', badge: true }] })
    const [dot] = dots(node)
    const [box] = findByClass(node, 'tc-annotation-badge-box')
    const [status] = findByClass(node, 'tc-annotation-badge-dot')
    const [text] = findByClass(node, 'tc-annotation-label')
    // Centered over the point, and entirely above it.
    const center = num(box?.attrs.x) + num(box?.attrs.width) / 2
    expect(center).toBeCloseTo(num(dot?.attrs.cx), 0)
    expect(num(box?.attrs.y) + num(box?.attrs.height)).toBeLessThan(num(dot?.attrs.cy))
    expect(num(box?.attrs.rx)).toBeCloseTo(num(box?.attrs.height) / 2, 0)
    // The status dot, then the text, inside the pill.
    expect(num(status?.attrs.cx)).toBeGreaterThan(num(box?.attrs.x))
    expect(num(text?.attrs.x)).toBeGreaterThan(num(status?.attrs.cx))
    expect(num(text?.attrs.x) + estimateTextWidth('Schema', 11)).toBeLessThanOrEqual(
      num(box?.attrs.x) + num(box?.attrs.width),
    )
    expect(text?.children.join('')).toBe('Schema')
  })

  test('badges of neighbouring points do not cover each other or other stems', () => {
    const node = render({
      annotations: [
        { x: 'Q1', y: 10, label: 'A long first badge', badge: true, stem: true },
        { x: 'Q2', y: 30, label: 'A long second badge', badge: true, stem: true },
        { x: 'Q3', y: 20, label: 'A long third badge', badge: true, stem: true },
      ],
    })
    const boxes = findByClass(node, 'tc-annotation-badge-box').map((b) => ({
      l: num(b.attrs.x),
      t: num(b.attrs.y),
      r: num(b.attrs.x) + num(b.attrs.width),
      b: num(b.attrs.y) + num(b.attrs.height),
    }))
    expect(boxes).toHaveLength(3)
    for (const [i, p] of boxes.entries()) {
      for (const q of boxes.slice(i + 1)) {
        expect(p.r <= q.l || q.r <= p.l || p.b <= q.t || q.b <= p.t).toBe(true)
      }
    }
  })
})

describe('callouts', () => {
  const box = (node: VNode, i = 0) => {
    const r = findByClass(node, 'tc-annotation-callout')[i]
    const x = num(r?.attrs.x)
    const y = num(r?.attrs.y)
    return { l: x, t: y, r: x + num(r?.attrs.width), b: y + num(r?.attrs.height) }
  }

  test('a point label goes in a box set off from the dot, a line leading back', () => {
    const node = render({ annotations: [{ x: 'Q2', y: 30, label: 'Launch', callout: true }] })
    const [dot] = findByClass(node, 'tc-annotation-dot')
    const [leader] = findByClass(node, 'tc-annotation-leader')
    const { l, t, r, b } = box(node)
    const cx = num(dot?.attrs.cx)
    const cy = num(dot?.attrs.cy)
    // Up and to the right of the dot, clear of it.
    expect(l).toBeGreaterThan(cx)
    expect(b).toBeLessThan(cy - 10)
    // The leader runs from just off the dot to the box's nearest corner.
    expect(Math.hypot(num(leader?.attrs.x1) - cx, num(leader?.attrs.y1) - cy)).toBeCloseTo(6, 0)
    expect([num(leader?.attrs.x2), num(leader?.attrs.y2)]).toEqual([l, b])
    // The text is inside the box.
    const [text] = findByClass(node, 'tc-annotation-callout-label')
    expect(text?.children).toEqual(['Launch'])
    expect(num(text?.attrs.x)).toBeGreaterThan(l)
    expect(num(text?.attrs.y)).toBeLessThan(b)
    expect(num(text?.attrs.y)).toBeGreaterThan(t)
    expect(r).toBeLessThanOrEqual(400)
  })

  test('near the top it hangs below the dot; two callouts do not cover each other', () => {
    const node = render({
      annotations: [
        { x: 'Q4', y: 40, label: 'Record', callout: true },
        { x: 'Q3', y: 20, label: 'Dip', callout: true },
      ],
    })
    const [top] = findByClass(node, 'tc-annotation-dot')
    expect(box(node).t).toBeGreaterThan(num(top?.attrs.cy))
    const a = box(node, 0)
    const b = box(node, 1)
    expect(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t).toBe(true)
  })

  test('without callout a point keeps its plain label', () => {
    const node = render({ annotations: [{ x: 'Q2', y: 30, label: 'Launch' }] })
    expect(findByClass(node, 'tc-annotation-callout')).toHaveLength(0)
    expect(findByClass(node, 'tc-annotation-leader')).toHaveLength(0)
  })
})
