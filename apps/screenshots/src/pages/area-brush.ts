import { area } from '@tabler/charts'
// Enables `brush`, `selection`, `zoom` and `view`.
import '@tabler/charts/zoom'
import { chart } from '../dom.ts'
import { C, definePage } from '../page.ts'

// A made-up website: 120 days of traffic, the same on every run.
const DAYS = 120
const labels = Array.from({ length: DAYS }, (_, day) => Date.UTC(2026, 5, 3 + day))
const values = labels.map((_, day) =>
  Math.round(1800 + 420 * Math.sin(day / 9) + 210 * Math.sin(day * 0.9) + day * 4.5),
)
const data = { labels, series: [{ name: 'Visitors', values }] }
const shared = {
  type: area,
  data,
  x: { type: 'time', utc: true },
  legend: false,
  sync: 'traffic',
}

export default definePage({
  title: 'Website traffic',
  subtitle: 'The range marked on the chart below is what the chart above shows',
  width: 760,
  render(body) {
    const style = { '--tc-color-1': C.blue }
    chart(
      body,
      {
        ...shared,
        title: 'Visitors',
        y: { format: { notation: 'compact' } },
        aspectRatio: 2.6,
        // Room for the last date of the brush, so both plots end together.
        padding: { right: 12 },
      },
      style,
    )
    chart(
      body,
      {
        ...shared,
        title: 'Range of the chart above',
        y: { show: false, grid: false },
        height: 96,
        tooltip: false,
        brush: true,
        selection: { start: 62, end: 96 },
      },
      style,
    )
  },
})
