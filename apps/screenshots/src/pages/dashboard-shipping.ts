import { bar, gauge } from '@tabler/charts'
import { dashboard, daysFrom, mean, num, shortDate, sum } from '../dashboard.ts'
import { C } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up warehouse over three weeks; a storm holds up two days of parcels.
const random = seeded(53)
const DAYS = daysFrom(Date.UTC(2026, 10, 9), 22)
const week = [1.16, 1.04, 1, 1.02, 1.1, 0.62, 0.44]
const parcels = DAYS.map((_, day) =>
  Math.round(1480 * (week[day % 7] as number) * (1 + day * 0.012) + random() * 130),
)
const late = parcels.map((count, day) =>
  Math.round(count * (day === 10 ? 0.31 : day === 11 ? 0.22 : 0.025 + random() * 0.035)),
)
const onTime = parcels.map((count, day) => count - (late[day] as number))
const share = onTime.map((count, day) => (count / (parcels[day] as number)) * 100)
const hours = DAYS.map((_, day) => 27 + (day === 10 ? 13 : day === 11 ? 8 : 0) + random() * 3)
const returns = parcels.map((count) => Math.round(count * (0.03 + random() * 0.014)))
const overall = (sum(onTime) / sum(parcels)) * 100

export default dashboard({
  title: 'Parcel deliveries',
  subtitle: '9 to 30 November 2026, all carriers',
  tiles: [
    {
      name: 'Delivered',
      value: num(sum(parcels)),
      note: `${num(mean(parcels))} a day`,
      data: parcels,
      variant: 'bar',
      color: C.blue,
    },
    {
      name: 'On time',
      value: `${num(overall, 1)}%`,
      note: `worst day ${num(Math.min(...share), 1)}%`,
      data: share,
      color: C.teal,
    },
    {
      name: 'Time to the door',
      value: `${num(mean(hours))} h`,
      note: `peak ${num(Math.max(...hours))} h in the storm`,
      data: hours,
      color: C.amber,
    },
    {
      name: 'Returns',
      value: num(sum(returns)),
      note: `${num((sum(returns) / sum(parcels)) * 100, 1)}% of parcels`,
      data: returns,
      variant: 'area',
      color: C.coral,
    },
  ],
  main: {
    title: 'Parcels by day',
    config: {
      type: bar,
      data: {
        labels: DAYS,
        series: [
          { name: 'On time', values: onTime, color: C.blue },
          { name: 'Late', values: late, color: C.coral },
        ],
      },
      stacked: true,
      x: { format: shortDate },
      y: { format: { notation: 'compact' } },
      annotations: [{ x: DAYS[10] as number, label: 'Storm', color: C.amber }],
      radius: 3,
    },
  },
  side: {
    title: 'Delivered on time',
    config: {
      type: gauge,
      data: { name: 'On time', value: Math.round(overall * 10) / 10, color: C.teal },
      startAngle: -135,
      angle: 270,
      thickness: 16,
      cornerRadius: 8,
      center: { value: `${num(overall, 1)}%`, label: 'goal 95%' },
      format: (value: number) => `${value}%`,
    },
  },
  hover: { x: 0.545, y: 0.4 },
})
