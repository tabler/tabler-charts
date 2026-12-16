/** A time axis finds its categories by time, however a date is written, for everything that asks. */
import { describe, expect, test } from 'vitest'
import { type ChartConfig, renderChart } from '../chart.ts'
import '../annotations.ts'
import '../time.ts'
import '../zoom.ts'
import { area, bar, candlestick, line } from '../index.ts'
import { indexOfLabel } from '../interaction.ts'
import { findByClass } from '../test-utils.ts'
import { type CartesianOptions, categoryPlaces, type Label } from './cartesian.ts'
import { viewWindow } from './view.ts'

// Trading days: no Saturday the 10th, no Sunday the 11th.
const days = ['05', '06', '07', '08', '09', '12', '13'].map((day) => `2026-01-${day}`)
const asDate = (day: string) => new Date(`${day}T00:00`)
const forms: [string, (day: string) => Label][] = [
  ['text', (day) => day],
  ['Date', asDate],
  ['timestamp', (day) => asDate(day).getTime()],
]
const pairs = forms.flatMap(([a, write]) => forms.map(([b, ask]) => [a, b, write, ask] as const))

const build = (type: unknown, labels: Label[], config: object = {}, series: object = {}) =>
  renderChart(
    {
      type,
      locale: 'en-US',
      x: { type: 'time' },
      data:
        type === candlestick
          ? labels.map((x, i) => ({ x, open: i + 1, high: i + 3, low: i, close: i + 2 }))
          : { labels, series: [{ name: 'A', values: labels.map((_, i) => i + 1), ...series }] },
      ...config,
    } as unknown as ChartConfig<object>,
    { width: 500, height: 200 },
    'p',
  )
type Built = ReturnType<typeof build>
const find = (chart: Built, name: string) => findByClass(chart.svg, name)
const hit = (chart: Built, index: number) => chart.interaction?.hitIndex(index)
const lineAt = (chart: Built) => {
  const [mark] = find(chart, 'tc-annotation-line')
  return mark ? Number(mark.attrs.x1) : null
}
const bandOf = (chart: Built) => {
  const [mark] = find(chart, 'tc-annotation-band')
  // M x,y H x V y H x Z
  const xs = [...String(mark?.attrs.d).matchAll(/[MH](-?[\d.]+)/g)].map((m) => Number(m[1]))
  return mark ? [Math.min(...xs), Math.max(...xs)] : null
}
const slot = (chart: Built, index: number) => {
  const mark = hit(chart, index)?.highlight
  if (mark?.kind !== 'band') throw new Error('no band')
  return [mark.x, mark.x + mark.width] as const
}

describe.each(pairs)('labels as %s, asked with %s', (_, __, write, ask) => {
  const labels = days.map(write)

  test.each([
    ['bar', bar],
    ['candlestick', candlestick],
  ])('annotations on %s', (_name, type) => {
    const at = (x: unknown) => build(type, labels, { annotations: [{ x }] })
    const day = at(ask('2026-01-07'))
    expect(lineAt(day)).toBeCloseTo(hit(day, 2)?.x as number, 0)
    // Saturday: in the gap between Friday and Monday.
    const gap = lineAt(at(ask('2026-01-10'))) as number
    expect(gap).toBeGreaterThan(slot(day, 4)[1])
    expect(gap).toBeLessThan(slot(day, 5)[0])
    // Wednesday to Sunday covers Wednesday to Friday.
    const [from, to] = bandOf(at([ask('2026-01-07'), ask('2026-01-11')])) as number[]
    expect(from).toBeCloseTo(slot(day, 2)[0], 0)
    expect(to).toBeCloseTo(slot(day, 4)[1], 0)
  })

  test('dashFrom', () => {
    for (const type of [line, area]) {
      const cut = (day: string) => {
        const chart = build(type, labels, {}, { dashFrom: ask(day) })
        return find(chart, 'tc-line-dashed').length
      }
      expect([cut('2026-01-08'), cut('2026-01-10')]).toEqual([1, 1])
    }
    const light = (day: string) =>
      find(build(bar, labels, {}, { dashFrom: ask(day) }), 'tc-bar-forecast').length
    // After Friday, or after Saturday: Monday and Tuesday.
    expect([light('2026-01-09'), light('2026-01-10')]).toEqual([2, 2])
  })

  test('highlightLabel(): the day itself, never its neighbour', () => {
    for (const type of [line, bar, candlestick]) {
      const { interaction } = build(type, labels)
      const indexOf = (day: string) => {
        const label = ask(day)
        return interaction && indexOfLabel(interaction, label instanceof Date ? +label : label)
      }
      expect(indexOf('2026-01-07')).toBe(2)
      expect(indexOf('2026-01-10')).toBeUndefined()
    }
  })
})

test('a line dashed from a day between two categories starts at the next one', () => {
  const cutAt = (dashFrom: string) =>
    JSON.stringify(find(build(line, days, {}, { dashFrom }), 'tc-line-dashed').map((n) => n.attrs))
  const clip = (dashFrom: string) =>
    JSON.stringify(build(line, days, {}, { dashFrom }).svg).match(/"x":-?\d+[^}]*"width":100000/g)
  expect(cutAt('2026-01-10')).toBe(cutAt('2026-01-12'))
  expect(clip('2026-01-10')).not.toBeNull()
  expect(clip('2026-01-10')).toEqual(clip('2026-01-12'))
})

test('a band is cut to the data, and none is drawn over no category', () => {
  const at = (x: unknown) => build(bar, days, { annotations: [{ x }] })
  const all = at(['2025-12-01', '2026-03-01'])
  expect(bandOf(all)?.[0]).toBeCloseTo(slot(all, 0)[0], 0)
  expect(bandOf(all)?.[1]).toBeCloseTo(slot(all, 6)[1], 0)
  expect(bandOf(at(['2026-01-10', '2026-01-11']))).toBeNull()
  expect(bandOf(at(['2026-02-01', '2026-03-01']))).toBeNull()
  expect(lineAt(at('2025-12-01'))).toBeNull()
  expect(lineAt(at('2026-03-01'))).toBeNull()
  expect(lineAt(at('soon'))).toBeNull()
})

test('a point stands between two categories too, also on horizontal and right-to-left bars', () => {
  const point = { annotations: [{ x: '2026-01-10', y: 3 }] }
  for (const config of [{}, { rtl: true }, { orientation: 'horizontal' }]) {
    const chart = build(bar, days, { ...point, ...config })
    const [dot] = find(chart, 'tc-annotation-dot')
    const flat = 'orientation' in config
    const along = Number(flat ? dot?.attrs.cy : dot?.attrs.cx)
    const center = (i: number) => (flat ? hit(chart, i)?.y : hit(chart, i)?.x) as number
    expect(along).toBeCloseTo((center(4) + center(5)) / 2, 0)
  }
})

test('zoomed past dashFrom, every bar in sight is a forecast', () => {
  const series = { dashFrom: asDate('2026-01-10') }
  const chart = build(bar, days, { view: { start: 5 } }, series)
  expect(find(chart, 'tc-bar')).toHaveLength(2)
  expect(find(chart, 'tc-bar-forecast')).toHaveLength(2)
  const named = {
    data: { labels: ['a', 'b', 'c'], series: [{ name: 'A', values: [1, 2, 3], dashFrom: 'a' }] },
  }
  expect(viewWindow({ ...named, view: { start: 1 } }).data.series[0]?.dashFrom).toBe('b')
})

describe('categoryPlaces()', () => {
  const places = (labels: Label[], x: object) =>
    categoryPlaces({ data: { labels, series: [] }, x } as CartesianOptions)

  test('names are the same or not, without a time axis', () => {
    const place = places(days, {})
    expect(place('2026-01-07')).toBe(2)
    expect(place(asDate('2026-01-07'))).toBeNaN()
    expect(place('2026-01-10')).toBeNaN()
  })

  test('reads text on the clock of the chart', () => {
    const place = places(days, { type: 'time', utc: true })
    expect(place(Date.UTC(2026, 0, 7))).toBe(2)
    expect(place(Date.UTC(2026, 0, 7, 12))).toBe(2.5)
  })

  test('before the first, after the last, and what is no date', () => {
    const place = places(days, { type: 'time' })
    expect([place('2025-01-01'), place('2027-01-01')]).toEqual([-0.5, 6.5])
    expect(place('soon')).toBeNaN()
    expect(places([], { type: 'time' })('2026-01-01')).toBe(-0.5)
  })
})
