import { bar, map } from '@tabler/charts'
import { world } from '@tabler/charts/maps/world'
import { dashboard, last, num, sum } from '../dashboard.ts'
import { C, MONTHS, tint } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up app's users around the world, in teal over gray.
const random = seeded(103)
const USERS: Record<string, number> = {
  US: 41200,
  DE: 28400,
  BR: 22100,
  IN: 19800,
  GB: 17300,
  FR: 14900,
  PL: 12600,
  CA: 11800,
  ES: 10400,
  AU: 9300,
  JP: 8800,
  IT: 8100,
  MX: 7600,
  NL: 6900,
  SE: 5200,
  TR: 4900,
  ID: 4700,
  AR: 4300,
  ZA: 3600,
  NO: 3100,
  CO: 2900,
  EG: 2600,
  KR: 2500,
  CL: 2100,
  NG: 1900,
  UA: 1800,
  TH: 1700,
  VN: 1600,
  MA: 1300,
  SA: 1200,
  PE: 1100,
  KE: 900,
  FI: 2400,
  NZ: 1900,
  PT: 2700,
}
const TOP: [name: string, code: string][] = [
  ['United States', 'US'],
  ['Germany', 'DE'],
  ['Brazil', 'BR'],
  ['India', 'IN'],
  ['UK', 'GB'],
  ['France', 'FR'],
]
const total = sum(Object.values(USERS))
// The year up to today's total.
const users = MONTHS.map((_, month) =>
  month === 11 ? total : Math.round(total * (0.58 + month * 0.036 + random() * 0.015)),
)
const joined = users.map((count, month) =>
  Math.round(count - (users[month - 1] ?? total * 0.55) + count * 0.02),
)
const countries = MONTHS.map((_, month) => Math.round(21 + (month * 14) / 11))
const abroad = MONTHS.map((_, month) => 76 + month * 0.55 + random() * 0.9)
abroad[11] = (1 - (USERS.US as number) / total) * 100

export default dashboard({
  title: 'Users around the world',
  subtitle: 'December 2025, with the year up to it',
  tiles: [
    {
      name: 'Active users',
      value: num(total),
      note: `from ${num(users[0] as number)} in January`,
      data: users,
      variant: 'area',
      color: C.teal,
    },
    {
      name: 'New users',
      value: num(last(joined)),
      note: `${num(sum(joined))} this year`,
      data: joined,
      variant: 'bar',
      color: C.slate,
    },
    {
      name: 'Countries',
      value: String(last(countries)),
      note: `from ${countries[0]} in January`,
      data: countries,
      color: C.slate,
    },
    {
      name: 'Outside the US',
      value: `${num(last(abroad))}%`,
      note: `from ${num(abroad[0] as number)}% in January`,
      data: abroad,
      color: C.slate,
    },
  ],
  main: {
    title: 'Active users by country',
    config: {
      type: map,
      map: world,
      data: USERS,
      min: 0,
      max: 42000,
      colors: [tint(C.teal, 22), C.teal],
      format: (value: number) => num(value),
      aspectRatio: 1.95,
    },
  },
  side: {
    title: 'Largest countries',
    config: {
      type: bar,
      orientation: 'horizontal',
      data: {
        labels: TOP.map(([name]) => name),
        series: [
          {
            name: 'Active users',
            values: TOP.map(([, code]) => USERS[code] as number),
            color: tint(C.teal, 75),
          },
        ],
      },
      // Room for the value after the longest bar.
      y: { show: false, grid: false, nice: false, max: 60000 },
      valueLabels: { format: { notation: 'compact', maximumFractionDigits: 1 } },
      legend: false,
      maxBarWidth: 14,
      aspectRatio: 0.93,
    },
  },
})
