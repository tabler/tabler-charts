// @vitest-environment happy-dom
/** Text without a time zone is a time on the clock of the chart, wherever the reader is. */
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest'
import type { ChartConfig } from '../chart.ts'

const zone = process.env.TZ
afterAll(() => {
  if (zone === undefined) delete process.env.TZ
  else process.env.TZ = zone
})

const days = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04', '2026-01-05']
const size = { width: 500, height: 200 }

describe.each(['America/New_York', 'UTC', 'Europe/Warsaw', 'Asia/Tokyo'])('in %s', (name) => {
  // Fresh modules: date formatters are kept, with the time zone they were made in.
  beforeEach(() => {
    process.env.TZ = name
    vi.resetModules()
  })

  test('reads days, months and years, times, and moments', async () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(name)
    const { toMs } = await import('./moment.ts')
    for (const [value, local, utc] of [
      ['2026-03-05', new Date(2026, 2, 5), Date.UTC(2026, 2, 5)],
      ['2026-03', new Date(2026, 2, 1), Date.UTC(2026, 2, 1)],
      ['2026', new Date(2026, 0, 1), Date.UTC(2026, 0, 1)],
      ['2026-03-05T10:30', new Date(2026, 2, 5, 10, 30), Date.UTC(2026, 2, 5, 10, 30)],
      ['2026-03-05 10:30:15', new Date(2026, 2, 5, 10, 30, 15), Date.UTC(2026, 2, 5, 10, 30, 15)],
      ['Mar 5, 2026', new Date(2026, 2, 5), Date.UTC(2026, 2, 5)],
      ['3/5/2026 10:30 PM', new Date(2026, 2, 5, 22, 30), Date.UTC(2026, 2, 5, 22, 30)],
    ] as const) {
      expect(toMs(value), value).toBe(local.getTime())
      expect(toMs(value, true), `${value} utc`).toBe(utc)
    }
    // A moment is the same on every clock.
    const moment = Date.UTC(2026, 2, 5, 10, 30)
    for (const value of [
      moment,
      new Date(moment),
      '2026-03-05T10:30Z',
      '2026-03-05T10:30:00.000Z',
      '2026-03-05T12:30+02:00',
      '2026-03-05T05:30:00-0500',
      'Thu, 05 Mar 2026 10:30:00 GMT',
    ]) {
      expect(toMs(value), `${value}`).toBe(moment)
      expect(toMs(value, true), `${value} utc`).toBe(moment)
    }
    for (const value of ['2026-13', 'soon', Number.NaN, 8.64e15 + 1])
      for (const utc of [false, true]) expect(toMs(value, utc), `${value}`).toBeNaN()
  })

  test.each([false, true])('every chart type shows the day it was given, utc: %s', async (utc) => {
    const { renderChart } = await import('../chart.ts')
    const { line, bar, candlestick, calendar, rangeBar } = await import('../index.ts')
    const first = (config: object) =>
      renderChart(
        { locale: 'en-US', ...config } as ChartConfig<object>,
        size,
        'm',
      ).interaction?.hitIndex(0)
    const x = { type: 'time', utc }
    const data = { labels: days, series: [{ name: 'A', values: [1, 2, 3, 4, 5] }] }
    expect(first({ type: line, data, x })?.title).toBe('Jan 1, 2026')
    expect(first({ type: bar, data, x })?.title).toBe('Jan 1, 2026')
    const candles = days.map((day) => ({ x: day, open: 1, high: 4, low: 0, close: 3 }))
    expect(first({ type: candlestick, data: candles, x })?.title).toBe('Jan 1, 2026')
    const entries = days.map((date, value) => ({ date, value }))
    expect(first({ type: calendar, data: entries, utc })?.label).toBe('2026-01-01')
    // The first day of the range, set apart from the data.
    const from = { type: calendar, data: entries, utc, from: '2026-01-02', to: '2026-01-03' }
    expect(first(from)?.label).toBe('2026-01-02')
    const range = first({ type: rangeBar, data: [{ name: 'P', from: days[0], to: days[4] }], x })
    expect(range?.items[0]?.text).toMatch(/^Jan 1, 2026 – Jan 5, 2026$/)
  })

  test.each([false, true])('points and annotations stand on the ticks, utc: %s', async (utc) => {
    const { chartToString, renderChart } = await import('../chart.ts')
    const { line } = await import('../index.ts')
    const config = {
      type: line,
      locale: 'en-US',
      data: { labels: days, series: [{ name: 'A', values: [1, 2, 3, 4, 5] }] },
      x: { type: 'time', utc },
    }
    const third = renderChart(config as ChartConfig<object>, size, 'm').interaction?.hitIndex(2)
    const at = Math.round((third?.x ?? 0) * 100) / 100
    const marked = { ...config, annotations: [{ x: '2026-01-03', label: 'E' }] }
    const svg = chartToString(marked as ChartConfig<object>, size)
    expect(svg).toMatch(new RegExp(`translate\\(${at}px[^>]*>(<[^>]*>)*Jan 3<`))
    expect(svg.match(new RegExp(`tc-annotation[^]*?(x1="|M|translate\\()${at}`))).not.toBeNull()
  })

  test('time axes are matched by time, however it is written', async () => {
    const { Chart, flush, line } = await import('../index.ts')
    const make = (labels: readonly (string | number | Date)[], more: object = {}) => {
      const el = document.createElement('div')
      document.body.append(el)
      const series = [{ name: 'A', values: labels.map((_, i) => i) }]
      const x = { type: 'time' }
      const config = { type: line, data: { labels, series }, x, sync: 'm', ...size, ...more }
      return new Chart(el, config as ChartConfig<object>)
    }
    const local = days.map((_, i) => new Date(2026, 0, i + 1))
    const charts = [
      make(days),
      make(local),
      make(local.map(Number)),
      // A category axis is still matched by its text.
      make(days, { x: {} }),
    ]
    const [lead] = charts
    const hit = lead?.interaction?.hitIndex(3)
    lead?.highlightAt(hit?.x ?? 0, (hit?.area.y ?? 0) + 5)
    expect(charts.map((chart) => chart.active?.index)).toEqual([3, 3, 3, 3])
    // What the page gave is still what it gets.
    expect(charts[0]?.active?.label).toBe('2026-01-04')
    expect(charts[0]?.highlightLabel(new Date(2026, 0, 2))?.index).toBe(1)
    flush()
    for (const chart of charts) chart.destroy()
  })
})
