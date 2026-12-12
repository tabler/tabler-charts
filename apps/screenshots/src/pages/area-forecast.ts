import { area } from '@tabler/charts'
import { C, definePage } from '../page.ts'

// Daily volume with a forecast: past November 7 the lines are dashed, the
// areas hatched, and a labelled line marks where the forecast starts.
const days = Array.from({ length: 41 }, (_, i) => new Date(Date.UTC(2025, 9, 7 + i)))
const label = (d: Date) =>
  d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const wave = (i: number, base: number, slope: number, swing: number) =>
  Math.round(base + slope * i + swing * Math.sin(i * 1.3) + (swing / 2) * Math.cos(i * 0.7))
const cut = 31

export default definePage({
  title: 'Monthly volume',
  subtitle: 'Daily volume by channel, euros; forecast from November 7',
  source: 'Illustrative data',
  config: {
    type: area,
    data: {
      labels: days.map(label),
      series: [
        {
          name: 'Online',
          values: days.map((_, i) => wave(i, 18000, 220, 500)),
          color: C.violet,
          dashFrom: label(days[cut] as Date),
        },
        {
          name: 'In store',
          values: days.map((_, i) => wave(i, 11000, 100, 450)),
          color: C.rose,
          dashFrom: label(days[cut] as Date),
        },
      ],
    },
    curve: 'monotone',
    annotations: [
      { x: label(days[cut] as Date), label: 'Forecast', dash: '4 3', labelBackground: true },
    ],
    y: {
      zero: true,
      format: { style: 'currency', currency: 'EUR', notation: 'compact' },
    },
    aspectRatio: 2,
  },
})
