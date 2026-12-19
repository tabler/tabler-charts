import { bar, Chart, line, scatter } from '@tabler/charts'
import type { Demo } from '../demo.ts'

const DAYS = 42
const DAY = 86_400_000
const start = Date.UTC(2026, 8, 1)
const days = Array.from({ length: DAYS }, (_, i) => start + i * DAY)
/** A week that repeats over a slow rise, the same on every load. */
const visits = days.map((_, i) =>
  Math.round(1200 + i * 14 + 260 * Math.sin((i * 2 * Math.PI) / 7) + 90 * Math.sin(i * 1.7)),
)
/** Points around a line, the same on every load. */
const cloud = (n: number, slope: number, base: number, spread: number, phase: number) =>
  Array.from({ length: n }, (_, i) => {
    const x = 20 + ((i * 37 + phase * 11) % 60) + (i % 5)
    const y =
      base + slope * x + spread * Math.sin(i * 2.3 + phase) + (spread / 2) * Math.cos(i * 5.1)
    return { x, y: Math.round(y * 10) / 10 }
  })

type Kind = 'linear' | 'movingAverage' | 'average' | 'median'

export const trendDemo: Demo = {
  id: 'trend',
  title: 'Trend lines',
  description:
    "trend on a series draws a line worked out from its values, over the series and in its color: 'linear' is the line of best fit, 'movingAverage' the average of the last window values, 'average' and 'median' a level line. A line with a name is read in the tooltip and the data table. It hides with its series, and is worked out from all the values, also when a zoom shows a part of them. A scatter series takes trend: 'linear'.",
  mount(el, controls) {
    el.classList.add('demo-quad')
    const host = () => {
      const div = document.createElement('div')
      el.append(div)
      return div
    }
    let kind: Kind = 'movingAverage'
    let window = 7
    const names: Record<Kind, string> = {
      linear: 'Trend',
      movingAverage: 'Moving average',
      average: 'Average',
      median: 'Median',
    }
    const trend = () =>
      kind === 'movingAverage'
        ? { type: kind, window, name: `${window}-day average` }
        : { type: kind, name: names[kind] }
    const daily = () => ({
      labels: days,
      series: [{ name: 'Visits', values: visits, trend: trend() }],
    })
    const visitsChart = new Chart(host(), {
      type: line,
      locale: 'en-US',
      title: 'Visits a day',
      x: { type: 'time', utc: true },
      y: { format: { notation: 'compact' } },
      curve: 'linear',
      data: daily(),
    })
    new Chart(host(), {
      type: bar,
      locale: 'en-US',
      title: 'Orders a month',
      data: {
        labels: [
          'Jan',
          'Feb',
          'Mar',
          'Apr',
          'May',
          'Jun',
          'Jul',
          'Aug',
          'Sep',
          'Oct',
          'Nov',
          'Dec',
        ],
        series: [
          {
            name: 'Orders',
            values: [310, 284, 352, 371, 340, 398, 420, 388, 451, 467, 440, 512],
            trend: { type: 'linear', name: 'Trend' },
          },
        ],
      },
    })
    new Chart(host(), {
      type: line,
      locale: 'en-US',
      title: 'Response time',
      y: { format: (v: number) => `${v} ms` },
      data: {
        labels: Array.from({ length: 24 }, (_, i) => `${i}:00`),
        series: [
          {
            name: 'API',
            values: [
              182, 176, 171, 168, 170, 175, 190, 214, 236, 242, 238, 251, 262, 247, 239, 244, 258,
              310, 276, 232, 214, 201, 193, 186,
            ],
            trend: [
              { type: 'average', name: 'Average' },
              { type: 'median', name: 'Median', dash: '1 4' },
            ],
          },
        ],
      },
    })
    new Chart(host(), {
      type: scatter,
      locale: 'en-US',
      title: 'Price and rating',
      x: { title: 'Price' },
      y: { title: 'Rating' },
      data: {
        series: [
          { name: 'Hotels', points: cloud(40, 0.05, 1.2, 0.6, 1), trend: 'linear' },
          { name: 'Hostels', points: cloud(40, -0.02, 4.4, 0.5, 4), trend: 'linear' },
        ],
      },
    })

    const apply = () => visitsChart.update({ data: daily() })
    controls.select(
      'Visits',
      ['movingAverage', 'linear', 'average', 'median'] as const,
      kind,
      (value) => {
        kind = value
        apply()
      },
    )
    controls.range('Window', { min: 2, max: 21, step: 1, value: window }, (value) => {
      window = value
      apply()
    })
  },
}
