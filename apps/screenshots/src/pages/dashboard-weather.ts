import { bar, radar } from '@tabler/charts'
import { dashboard, daysFrom, mean, num, shortDate, sum } from '../dashboard.ts'
import { C } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up garden weather station in April: warmer by the week, with a cold
// and wet spell in the middle.
const random = seeded(67)
const DAYS = daysFrom(Date.UTC(2026, 3, 1), 30)
const spell = (day: number) => Math.exp(-((day - 14) ** 2) / 9)
const round = (value: number) => Math.round(value * 10) / 10
const high = DAYS.map((_, day) => round(11 + day * 0.32 - 6 * spell(day) + random() * 3.4))
const low = high.map((value) => round(value - 7.5 - random() * 2.5))
const rain = DAYS.map((_, day) =>
  round(random() < 0.35 + spell(day) ? 0.6 + random() * 3 + 10 * spell(day) : 0),
)
const humidity = rain.map((value) => Math.round(58 + value * 2.1 + random() * 8))
const pressure = rain.map((value) => Math.round(1019 - value * 1.3 + random() * 4))
const wettest = rain.indexOf(Math.max(...rain))

export default dashboard({
  title: 'Garden weather station',
  subtitle: 'April 2026',
  tiles: [
    {
      name: 'Average high',
      value: `${num(mean(high), 1)} °C`,
      note: `warmest day ${num(Math.max(...high), 1)} °C`,
      data: high,
      color: C.coral,
    },
    {
      name: 'Rainfall',
      value: `${num(sum(rain), 1)} mm`,
      note: `${rain.filter((value) => value > 0).length} days with rain`,
      data: rain,
      variant: 'bar',
      color: C.blue,
    },
    {
      name: 'Humidity',
      value: `${num(mean(humidity))}%`,
      note: `from ${Math.min(...humidity)}% to ${Math.max(...humidity)}%`,
      data: humidity,
      color: C.teal,
    },
    {
      name: 'Air pressure',
      value: `${num(mean(pressure))} hPa`,
      note: `lowest ${num(Math.min(...pressure))} hPa`,
      data: pressure,
      color: C.violet,
    },
  ],
  main: {
    title: 'Temperature and rain',
    config: {
      type: bar,
      data: {
        labels: DAYS,
        series: [
          { name: 'Rain', values: rain, axis: 'y2', color: C.blue },
          { name: 'High', values: high, type: 'line', color: C.coral },
          { name: 'Low', values: low, type: 'line', color: C.amber },
        ],
      },
      x: { format: shortDate },
      y: { format: (value: number) => `${value}°` },
      y2: { min: 0, max: 40, ticks: 4, format: (value: number) => `${value} mm` },
      radius: 2,
    },
  },
  side: {
    title: 'Wind direction, hours',
    config: {
      type: radar,
      data: {
        labels: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
        series: [{ name: 'Hours', values: [48, 36, 52, 61, 88, 164, 173, 98], color: C.teal }],
      },
      r: { min: 0, show: false, ticks: 4 },
      grid: 'circle',
      points: true,
      legend: false,
      aspectRatio: 0.95,
    },
  },
  hover: { x: (wettest + 1.9) / 33, y: 0.35 },
})
