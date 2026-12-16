import { area, heatmap } from '@tabler/charts'
import { dashboard, daysFrom, mean, num, sum } from '../dashboard.ts'
import { C, tint } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up hotel of 120 rooms in one color, blue: five weeks from a Monday,
// fuller at the weekends and towards the summer.
const random = seeded(89)
const ROOMS = { Standard: 70, Superior: 35, Suite: 15 }
const ALL = 120
const DAYS = daysFrom(Date.UTC(2026, 4, 4), 35)
const week = [0.58, 0.6, 0.64, 0.7, 0.88, 0.95, 0.72]
const booked = (rooms: number, taste: number) =>
  DAYS.map((_, day) =>
    Math.min(
      rooms,
      Math.round(rooms * ((week[day % 7] as number) * taste + day * 0.003 + random() * 0.07)),
    ),
  )
const standard = booked(ROOMS.Standard, 1)
const superior = booked(ROOMS.Superior, 0.92)
const suite = booked(ROOMS.Suite, 0.78)
const taken = DAYS.map(
  (_, day) => (standard[day] as number) + (superior[day] as number) + (suite[day] as number),
)
const occupancy = taken.map((count) => Math.round((count / ALL) * 100))
const rate = occupancy.map((share) => 84 + share * 0.62 + random() * 6)
const revenue = taken.map((count, day) => Math.round(count * (rate[day] as number)))
const stay = DAYS.map((_, day) => 2.1 + day * 0.012 + random() * 0.4)
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default dashboard({
  title: 'Hotel occupancy',
  subtitle: '4 May to 7 June 2026, 120 rooms',
  tiles: [
    {
      name: 'Occupancy',
      value: `${num(mean(occupancy))}%`,
      note: `best night ${Math.max(...occupancy)}%`,
      data: occupancy,
      variant: 'area',
      color: C.blue,
    },
    {
      name: 'Average room rate',
      value: `€${num(sum(revenue) / sum(taken))}`,
      note: `up to €${num(Math.max(...rate))}`,
      data: rate,
      color: C.blue,
    },
    {
      name: 'Room revenue',
      value: `€${num(sum(revenue))}`,
      note: `€${num(mean(revenue))} a night`,
      data: revenue,
      variant: 'bar',
      color: tint(C.blue, 60),
    },
    {
      name: 'Length of stay',
      value: `${num(mean(stay), 1)} nights`,
      note: `from ${num(Math.min(...stay), 1)} to ${num(Math.max(...stay), 1)}`,
      data: stay,
      color: C.blue,
    },
  ],
  main: {
    title: 'Rooms taken by type',
    config: {
      type: area,
      data: {
        labels: DAYS,
        series: [
          { name: 'Standard', values: standard, color: C.blue },
          { name: 'Superior', values: superior, color: tint(C.blue, 65) },
          { name: 'Suite', values: suite, color: tint(C.blue, 38) },
        ],
      },
      stacked: true,
      x: { type: 'time', utc: true },
      y: { max: ALL, ticks: 4 },
    },
    style: { '--tc-area-opacity': '0.28' },
  },
  side: {
    title: 'Occupancy by night',
    config: {
      type: heatmap,
      data: {
        labels: WEEKDAYS,
        series: Array.from({ length: 5 }, (_, row) => ({
          name: `W${row + 19}`,
          values: occupancy.slice(row * 7, row * 7 + 7),
        })),
      },
      min: 40,
      max: 100,
      x: { format: (label: string | number | Date) => String(label).slice(0, 1) },
      format: (value: number) => `${value}%`,
      gap: 3,
      radius: 4,
      aspectRatio: 0.93,
    },
    style: { '--tc-heat-color': C.blue },
  },
  hover: { x: 0.5, y: 0.35 },
})
