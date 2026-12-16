import { gauge, line } from '@tabler/charts'
import { dashboard, mean, num } from '../dashboard.ts'
import { C } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up meeting room on a working day, every quarter of an hour. Only
// air that needs a window open takes the amber.
const random = seeded(109)
const TIMES = Array.from({ length: 49 }, (_, i) => Date.UTC(2026, 10, 24, 7, i * 15))
const LIMIT = 1000
const MEETINGS: [from: number, to: number, people: number][] = [
  [8.5, 9.5, 6],
  [10, 11.75, 10],
  [13, 14, 5],
  [14.5, 16, 9],
]
let level = 430
const air = TIMES.map((_, i) => {
  const hour = 7 + i / 4
  const people = MEETINGS.find(([from, to]) => hour >= from && hour < to)?.[2] ?? 0
  level += people * 17 - (level - 420) * 0.13 + (random() - 0.5) * 14
  return Math.round(level)
})
const warmth = air.map((value, i) => 20.4 + (value - 430) / 520 + i * 0.012 + random() * 0.15)
const humidity = air.map((value) => 38 + (value - 430) / 75 + random() * 1.2)
const noise = air.map((_, i) => {
  const hour = 7 + i / 4
  const busy = MEETINGS.some(([from, to]) => hour >= from && hour < to)
  return Math.round((busy ? 54 : 34) + random() * 7)
})
const good = Math.round((air.filter((value) => value <= LIMIT).length / air.length) * 100)

export default dashboard({
  title: 'Meeting room air',
  subtitle: 'Tuesday, 24 November 2026, 7:00 to 19:00',
  tiles: [
    {
      name: 'Carbon dioxide',
      value: `${num(mean(air))} ppm`,
      note: `peak ${num(Math.max(...air))} ppm`,
      data: air,
      variant: 'area',
      color: C.amber,
    },
    {
      name: 'Temperature',
      value: `${num(mean(warmth), 1)} °C`,
      note: `up to ${num(Math.max(...warmth), 1)} °C`,
      data: warmth,
      color: C.slate,
    },
    {
      name: 'Humidity',
      value: `${num(mean(humidity))}%`,
      note: `from ${num(Math.min(...humidity))}% to ${num(Math.max(...humidity))}%`,
      data: humidity,
      color: C.slate,
    },
    {
      name: 'Noise',
      value: `${num(mean(noise))} dB`,
      note: `loudest ${Math.max(...noise)} dB`,
      data: noise,
      variant: 'bar',
      color: C.slate,
    },
  ],
  main: {
    title: 'Carbon dioxide through the day, ppm',
    config: {
      type: line,
      data: {
        labels: TIMES,
        series: [
          {
            name: 'Carbon dioxide',
            values: air,
            color: C.amber,
            threshold: { value: LIMIT, color: C.slate },
          },
        ],
      },
      x: { type: 'time', utc: true },
      y: { min: 400, max: 1400, ticks: 5, format: (value: number) => num(value) },
      annotations: [{ y: LIMIT, label: 'Open a window', color: C.amber }],
      legend: false,
      aspectRatio: 1.95,
    },
  },
  side: {
    title: 'Time with good air',
    config: {
      type: gauge,
      data: { name: 'Good air', value: good, color: C.slate },
      startAngle: -135,
      angle: 270,
      thickness: 14,
      cornerRadius: 7,
      center: { value: `${good}%`, label: 'under 1,000 ppm' },
      format: (value: number) => `${value}%`,
    },
  },
  hover: { x: 0.44, y: 0.2 },
})
