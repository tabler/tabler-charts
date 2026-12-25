import {
  area,
  bar,
  boxplot,
  bump,
  Chart,
  type ChartConfig,
  type ChartType,
  calendar,
  candlestick,
  donut,
  funnel,
  gauge,
  type Hit,
  h,
  heatmap,
  histogram,
  type Label,
  line,
  parliament,
  percentageBar,
  pie,
  radar,
  radialBar,
  rangeBar,
  sankey,
  scatter,
  slope,
  sparkline,
  treemap,
  waffle,
  waterfall,
} from '@tabler/charts'

/** A config for any chart type; cast to `ChartConfig` where it is used. */
type AnyConfig = { type: ChartType<never> } & Record<string, unknown>

import type { Demo } from '../demo.ts'

/** A gallery entry: a config plus how to present it. */
interface Item {
  title: string
  note: string
  config: AnyConfig
  /** Extra classes on the card (e.g. a theme override). */
  class?: string
  /** Inline CSS variables on the chart container. */
  style?: Record<string, string>
  /** Card width: 1 (default) or 2 columns. */
  span?: 1 | 2
}

// Deterministic data, so the gallery looks the same on every load. Each card
// draws from its own seed (made from its title), so adding, removing or
// moving a card never changes the data of the others.
let seed = 7
/** Build a card's config with the random sequence seeded by `name`. */
const seeded = <T>(name: string, build: () => T): T => {
  seed = 2166136261
  for (let i = 0; i < name.length; i++) seed = Math.imul(seed ^ name.charCodeAt(i), 16777619) >>> 0
  return build()
}
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}
const walk = (n: number, start: number, drift: number, min = 0) => {
  let v = start
  return Array.from({ length: n }, () => {
    v = Math.max(min, v + (rnd() - 0.45) * drift)
    return Math.round(v * 100) / 100
  })
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4']
const DAY = 86_400_000
const days = (n: number, from = Date.UTC(2026, 6, 1)) =>
  Array.from({ length: n }, (_, i) => from + i * DAY)

const common = { locale: 'en-US', aspectRatio: 1.9 } as const

const ITEMS: Item[] = [
  seeded('Revenue vs. costs', () => ({
    title: 'Revenue vs. costs',
    note: 'Two series, currency axis, last-value dots.',
    config: {
      type: line,
      ...common,
      data: {
        labels: MONTHS,
        series: [
          { name: 'Revenue', values: walk(12, 42000, 9000) },
          { name: 'Costs', values: walk(12, 31000, 5000) },
        ],
      },
      points: 'last',
      y: { format: { style: 'currency', currency: 'USD', notation: 'compact' } },
    },
  })),
  seeded('This week vs. last', () => ({
    title: 'This week vs. last',
    note: 'The comparison series is dashed and thinner (series.dash / series.width), y.max fixed.',
    config: {
      type: line,
      ...common,
      data: {
        labels: WEEKDAYS,
        series: [
          { name: 'This week', values: walk(7, 2100, 700, 800), width: 2.5 },
          { name: 'Last week', values: walk(7, 1700, 700, 800), dash: 4, width: 1.5 },
        ],
      },
      curve: 'monotone',
      points: 'none',
      y: { max: 3000, format: { notation: 'compact' } },
    },
  })),
  seeded('Temperature', () => ({
    title: 'Temperature',
    note: 'Negative values, linear curve, every point marked, °C format.',
    config: {
      type: line,
      ...common,
      data: {
        labels: MONTHS,
        series: [
          {
            name: 'Warsaw',
            values: [-3.2, -1.8, 2.4, 8.9, 14.2, 17.5, 19.6, 18.8, 13.7, 8.4, 3.1, -1.4],
          },
        ],
      },
      curve: 'linear',
      points: 'all',
      y: { format: (v: number) => `${v}°`, zero: true },
    },
  })),
  seeded('Missing data', () => ({
    title: 'Missing data',
    note: 'Gaps where the sensor was offline; step curve.',
    config: {
      type: line,
      ...common,
      data: {
        labels: days(30),
        series: [
          {
            name: 'Uptime %',
            values: walk(30, 99, 1.5).map((v, i) => (i > 9 && i < 14 ? null : Math.min(100, v))),
          },
        ],
      },
      x: { type: 'time', utc: true },
      curve: 'step',
      y: { min: 90, max: 100, format: (v: number) => `${v}%` },
      tooltip: { format: (hit: Hit) => `${hit.title}: ${hit.items[0]?.text ?? '–'}` },
    },
  })),
  seeded('Exponential growth', () => ({
    title: 'Exponential growth',
    note: 'Log scale keeps early values readable.',
    config: {
      type: line,
      ...common,
      data: {
        labels: Array.from({ length: 24 }, (_, i) => `M${i + 1}`),
        series: [
          {
            name: 'Users',
            values: Array.from({ length: 24 }, (_, i) => Math.round(120 * 1.32 ** i)),
          },
        ],
      },
      y: { scale: 'log', format: { notation: 'compact' } },
      x: { format: (l: Label, i: number) => (i % 6 === 0 ? String(l) : '') },
    },
  })),
  seeded('Nine series', () => ({
    title: 'Nine series',
    note: 'Eight palette slots, then the neutral "other" color; legend at the bottom.',
    config: {
      type: line,
      ...common,
      data: {
        labels: WEEKDAYS,
        series: Array.from({ length: 9 }, (_, i) => ({
          name: `Team ${i + 1}`,
          values: walk(7, 40 + i * 6, 12),
        })),
      },
      curve: 'linear',
      legend: { position: 'bottom' },
    },
    span: 2,
  })),
  seeded('Stacked areas', () => ({
    title: 'Stacked areas',
    note: 'Traffic by channel, solid fills, percent axis format off.',
    config: {
      type: area,
      ...common,
      data: {
        labels: days(21),
        series: [
          { name: 'Organic', values: walk(21, 1200, 300) },
          { name: 'Paid', values: walk(21, 600, 200) },
          { name: 'Social', values: walk(21, 300, 120) },
          { name: 'Email', values: walk(21, 150, 60) },
        ],
      },
      x: { type: 'time', utc: true },
      stacked: true,
      y: { format: { notation: 'compact' } },
    },
  })),
  seeded('100% stacked', () => ({
    title: '100% stacked',
    note: 'Market share per quarter, percent axis.',
    config: {
      type: area,
      ...common,
      data: {
        labels: [
          '2023 Q1',
          'Q2',
          'Q3',
          'Q4',
          '2024 Q1',
          'Q2',
          'Q3',
          'Q4',
          '2025 Q1',
          'Q2',
          'Q3',
          'Q4',
        ],
        series: [
          { name: 'Chrome', values: walk(12, 64, 3) },
          { name: 'Safari', values: walk(12, 19, 2) },
          { name: 'Edge', values: walk(12, 5, 1) },
          { name: 'Firefox', values: walk(12, 3, 1) },
        ],
      },
      stacked: 'percent',
      curve: 'linear',
    },
  })),
  seeded('Single series area', () => ({
    title: 'Single series area',
    note: 'No legend for one series; gradient fill; dots on every point.',
    config: {
      type: area,
      ...common,
      data: {
        labels: WEEKDAYS,
        series: [{ name: 'Sign-ups', values: [42, 61, 55, 78, 90, 34, 28] }],
      },
      points: 'all',
      y: { zero: true },
    },
  })),
  seeded('Grouped bars', () => ({
    title: 'Grouped bars',
    note: 'Three years side by side, compact currency.',
    config: {
      type: bar,
      ...common,
      data: {
        labels: QUARTERS,
        series: [
          { name: '2024', values: [1.2e6, 1.4e6, 1.1e6, 1.9e6] },
          { name: '2025', values: [1.5e6, 1.7e6, 1.6e6, 2.3e6] },
          { name: '2026', values: [1.8e6, 2.1e6, null, null] },
        ],
      },
      y: { format: { style: 'currency', currency: 'EUR', notation: 'compact' } },
      locale: 'de-DE',
    },
  })),
  seeded('Spend and leads', () => ({
    title: 'Spend and leads',
    note: 'Two bar series with two line series on the same axis (series.type).',
    config: {
      type: bar,
      ...common,
      data: {
        labels: MONTHS.slice(0, 6),
        series: [
          { name: 'Paid spend', values: walk(6, 40, 20, 10) },
          { name: 'Content spend', values: walk(6, 25, 15, 5) },
          { name: 'Leads', values: walk(6, 60, 30, 20), type: 'line' },
          { name: 'Trials', values: walk(6, 30, 20, 5), type: 'line', dash: 4 },
        ],
      },
    },
  })),
  seeded('Mentions', () => ({
    title: 'Mentions',
    note: 'Stacked bars with a total line over them; the line is not part of the stack.',
    config: {
      type: bar,
      ...common,
      data: {
        labels: WEEKDAYS,
        series: [
          { name: 'Web', values: walk(7, 30, 20, 5) },
          { name: 'Social', values: walk(7, 20, 15, 5) },
          { name: 'Other', values: walk(7, 10, 8, 2) },
          { name: 'Target', values: walk(7, 70, 10, 50), type: 'line', dash: 4, width: 1.5 },
        ],
      },
      stacked: true,
    },
  })),
  seeded('Latency vs. SLO', () => ({
    title: 'Latency vs. SLO',
    note: 'Annotations: an SLO line on the value axis and an incident on the time axis.',
    config: {
      type: line,
      ...common,
      data: {
        labels: Array.from({ length: 24 }, (_, h) => Date.UTC(2026, 8, 30, h)),
        series: [
          {
            name: 'p95 latency',
            values: Array.from({ length: 24 }, (_, h) =>
              Math.round(160 + rnd() * 60 + (h >= 14 && h <= 16 ? 180 : 0)),
            ),
          },
        ],
      },
      x: { type: 'time', utc: true },
      y: { format: { style: 'unit', unit: 'millisecond' } },
      area: true,
      annotations: [
        { y: 300, label: 'SLO 300 ms', color: 'var(--tc-color-8)' },
        {
          x: [Date.UTC(2026, 8, 30, 14), Date.UTC(2026, 8, 30, 16)],
          label: 'Incident',
          color: 'var(--tc-color-8)',
        },
      ],
    },
  })),
  seeded('Quota and season', () => ({
    title: 'Quota and season',
    note: 'A quota line across bars and the holiday season as a band of categories.',
    config: {
      type: bar,
      ...common,
      data: {
        labels: MONTHS,
        series: [
          {
            name: 'Orders',
            values: MONTHS.map((_, i) => Math.round(40 + rnd() * 30 + (i >= 9 ? 35 : 0))),
          },
        ],
      },
      annotations: [
        { x: ['Oct', 'Dec'], label: 'Holiday season' },
        { y: 80, label: 'Quota', position: 'start' },
      ],
    },
  })),
  seeded('Profit and loss', () => ({
    title: 'Profit and loss',
    note: 'Negative bars grow down, square corners, thin bars.',
    config: {
      type: bar,
      ...common,
      data: {
        labels: MONTHS,
        series: [{ name: 'Net', values: [12, 18, -6, 9, -14, 22, 30, 27, -3, 15, 21, 34] }],
      },
      radius: 0,
      maxBarWidth: 14,
      y: { format: { style: 'currency', currency: 'PLN', maximumFractionDigits: 0 } },
      locale: 'pl-PL',
    },
  })),
  seeded('Horizontal ranking', () => ({
    title: 'Horizontal ranking',
    note: 'Long category labels on the left, sorted values.',
    config: {
      type: bar,
      ...common,
      aspectRatio: 1.4,
      data: {
        labels: [
          'United States',
          'Germany',
          'United Kingdom',
          'France',
          'Netherlands',
          'Poland',
          'Spain',
        ],
        series: [{ name: 'Sessions', values: [48200, 21900, 19400, 12800, 9300, 8700, 6100] }],
      },
      orientation: 'horizontal',
      y: { format: { notation: 'compact' } },
      x: { grid: true },
    },
  })),
  seeded('Stacked horizontal', () => ({
    title: 'Stacked horizontal',
    note: 'Survey answers per question, 100% stacked, custom colors.',
    config: {
      type: bar,
      ...common,
      aspectRatio: 1.6,
      data: {
        labels: ['Ease of use', 'Performance', 'Design', 'Docs', 'Support'],
        series: [
          { name: 'Great', values: [62, 48, 71, 39, 55], color: '#2fb344' },
          { name: 'Okay', values: [28, 37, 21, 42, 30], color: '#f59f00' },
          { name: 'Poor', values: [10, 15, 8, 19, 15], color: '#d63939' },
        ],
      },
      orientation: 'horizontal',
      stacked: 'percent',
      maxBarWidth: 18,
    },
  })),
  seeded('Sales by region', () => ({
    title: 'Sales by region',
    note: 'Donut with a custom center label and a hidden slice.',
    config: {
      type: donut,
      ...common,
      aspectRatio: 1.6,
      data: [
        { name: 'EMEA', value: 4200 },
        { name: 'Americas', value: 3900 },
        { name: 'APAC', value: 2100 },
        { name: 'LATAM', value: 800 },
        { name: 'Internal', value: 300, hidden: true },
      ],
      center: { value: '11.0K', label: 'orders' },
      format: { notation: 'compact' },
    },
  })),
  seeded('Crypto price', () => ({
    title: 'Crypto price',
    note: 'Candlestick with a time axis and compact currency, like the crypto dashboard card.',
    config: {
      type: candlestick,
      ...common,
      data: (() => {
        let price = 95_000
        return Array.from({ length: 23 }, (_, i) => {
          const open = price
          const close = open + (rnd() - 0.47) * 6000
          price = close
          return {
            x: Date.UTC(2025, i, 1),
            open,
            high: Math.max(open, close) + rnd() * 3000,
            low: Math.min(open, close) - rnd() * 3000,
            close,
          }
        })
      })(),
      x: { type: 'time', utc: true },
      y: { format: { style: 'currency', currency: 'USD', notation: 'compact' } },
    },
    span: 2,
  })),
  seeded('Box plot', () => ({
    title: 'Box plot',
    note: 'Response times by weekday: a box from the first to the third quartile, the median across it, whiskers and dots for the slow requests far out.',
    config: {
      type: boxplot,
      ...common,
      y: { format: { suffix: ' ms' } },
      data: WEEKDAYS.map((name, d) => ({
        name,
        values: Array.from({ length: 40 }, () => {
          const usual = d < 5 ? 180 + d * 15 : 120
          const slow = rnd() < 0.06 ? usual * (1 + rnd()) : 0
          return Math.round(usual + (rnd() + rnd() - 1) * usual * 0.4 + slow)
        }),
      })),
    },
  })),
  seeded('Weekly activity', () => ({
    title: 'Weekly activity',
    note: 'A contribution-style heatmap: days by weeks, green, a missing week.',
    config: {
      type: heatmap,
      ...common,
      data: {
        labels: Array.from({ length: 10 }, (_, i) => `W${i + 1}`),
        series: WEEKDAYS.map((name, d) => ({
          name,
          values: Array.from({ length: 10 }, (_, w) =>
            w === 6 ? null : Math.round(rnd() * (d < 5 ? 10 : 4)),
          ),
        })),
      },
    },
    style: { '--tc-heat-color': '#2fb344' },
  })),
  {
    title: 'Busiest hours',
    note: 'Visits by weekday and hour in six shades, with the hours above the grid, a scale below it and outlines around the busiest and the quietest hours.',
    config: {
      type: heatmap,
      ...common,
      data: {
        labels: Array.from({ length: 13 }, (_, i) => String(i + 8)),
        series: [
          { name: 'Mon', values: [0, 5, 8, 5, 5, 3, 5, 5, 8, 5, 3, 1, 0] },
          { name: 'Tue', values: [0, 2, 5, 8, 5, 3, 5, 8, 8, 5, 3, 1, 0] },
          { name: 'Wed', values: [1, 5, 10, 10, 8, 5, 5, 8, 8, 5, 3, 1, 0] },
          { name: 'Thu', values: [0, 3, 5, 8, 5, 5, 8, 8, 10, 8, 5, 1, 1] },
          { name: 'Fri', values: [1, 5, 8, 8, 8, 5, 8, 12, 12, 12, 12, 1, 0] },
          { name: 'Sat', values: [0, 8, 10, 12, 12, 10, 8, 1, 0, 0, 0, 0, 0] },
          { name: 'Sun', values: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        ],
      },
      levels: 6,
      scale: true,
      x: { position: 'top' },
      outlines: [
        { series: 'Tue', x: ['8', '9'] },
        { series: 'Fri', x: ['15', '18'] },
      ],
      gap: 4,
      radius: 4,
    },
    style: { '--tc-heat-color': '#5f5636' },
  },
  seeded('Contribution calendar', () => ({
    title: 'Contribution calendar',
    note: 'Calendar: a year of days as a low strip of small squares, two kinds that add up (the legend filters them), green, a quiet fortnight in August.',
    config: {
      type: calendar,
      ...common,
      aspectRatio: undefined,
      utc: true,
      data: {
        series: ['Commits', 'Reviews'].map((name, k) => ({
          name,
          values: Array.from({ length: 52 * 7 }, (_, i) => {
            const date = Date.UTC(2026, 0, 5 + i)
            const weekday = i % 7 // 5 January 2026 is a Monday
            // Weekdays busy, weekends quiet, a fortnight away in August.
            const away = i >= 217 && i < 231
            const rate = away ? 0 : weekday < 5 ? 1 : 0.25
            return { date, value: Math.round(rnd() ** 2 * (k ? 5 : 12) * rate) }
          }),
        })),
      },
      legend: { position: 'bottom' },
    },
    style: { '--tc-heat-color': '#2fb344' },
    span: 2,
  })),
  seeded('Daily net change', () => ({
    title: 'Daily net change',
    note: "Calendar with colors: 'diverging': sign-ups minus cancellations per day, blue below zero and red above it, the two ends equally far from the neutral middle.",
    config: {
      type: calendar,
      ...common,
      aspectRatio: undefined,
      utc: true,
      colors: 'diverging',
      format: { signDisplay: 'exceptZero' },
      data: Array.from({ length: 52 * 7 }, (_, i) => ({
        date: Date.UTC(2026, 0, 5 + i),
        // A slow season on top of daily noise: losses in spring, gains in autumn.
        value: Math.round((rnd() - 0.5) * 14 - Math.cos((i / 364) * Math.PI * 2 - 1) * 8),
      })),
    },
    span: 2,
  })),
  seeded('Uptime SLA', () => ({
    title: 'Uptime SLA',
    note: 'Ranges: each band of values in its own color, named in the legend and the tooltip.',
    config: {
      type: heatmap,
      ...common,
      data: {
        labels: Array.from({ length: 12 }, (_, i) => `W${i + 1}`),
        series: ['API', 'Web', 'Search', 'Billing'].map((name) => ({
          name,
          values: Array.from({ length: 12 }, () => {
            // Mostly met, some weeks just below, an occasional outage.
            const r = rnd()
            const v =
              r < 0.08 ? 98.2 + rnd() * 0.8 : r < 0.25 ? 99.4 + rnd() * 0.45 : 99.9 + rnd() * 0.1
            return Math.round(v * 100) / 100
          }),
        })),
      },
      ranges: [
        { to: 99, color: '#d63939', name: 'Below 99%' },
        { from: 99, to: 99.9, color: '#f59f00', name: '99–99.9%' },
        { from: 99.9, color: '#2fb344', name: 'Met (99.9%+)' },
      ],
      format: { maximumFractionDigits: 2 },
    },
  })),
  seeded('Temperature anomaly', () => ({
    title: 'Temperature anomaly',
    note: 'A diverging scale: blue below normal, neutral at mid: 0, red above.',
    config: {
      type: heatmap,
      ...common,
      data: {
        labels: MONTHS,
        series: ['2022', '2023', '2024', '2025', '2026'].map((name, y) => ({
          name,
          values: MONTHS.map(() => Math.round(((rnd() - 0.55) * 4 + y * 0.35) * 10) / 10),
        })),
      },
      colors: ['var(--tc-color-1)', 'var(--tc-grid-color)', 'var(--tc-color-8)'],
      mid: 0,
      min: -2.5,
      max: 2.5,
      format: { signDisplay: 'exceptZero', style: 'unit', unit: 'celsius' },
    },
  })),
  seeded('Channels by week', () => ({
    title: 'Channels by week',
    note: 'colorBy: series — every row shades towards its own palette color; the legend hides rows.',
    config: {
      type: heatmap,
      ...common,
      data: {
        labels: Array.from({ length: 10 }, (_, i) => `W${i + 1}`),
        series: ['Direct', 'Search', 'Social', 'Email'].map((name) => ({
          name,
          values: Array.from({ length: 10 }, () => Math.round(rnd() * 100)),
        })),
      },
      colorBy: 'series',
    },
  })),
  seeded('Response times', () => ({
    title: 'Response times',
    note: 'Heatmap with a fixed range (min 0, max 800 ms) and no gap.',
    config: {
      type: heatmap,
      ...common,
      data: {
        labels: ['00', '04', '08', '12', '16', '20'],
        series: ['EU', 'US', 'APAC'].map((name) => ({
          name,
          values: Array.from({ length: 6 }, () => Math.round(100 + rnd() * 700)),
        })),
      },
      min: 0,
      max: 800,
      gap: 0,
      radius: 0,
      format: { style: 'unit', unit: 'millisecond' },
    },
    style: { '--tc-heat-color': '#d63939' },
  })),
  seeded('Gauge', () => ({
    title: 'Gauge',
    note: 'A single value with its share and name in the middle; round caps by default.',
    config: {
      type: gauge,
      ...common,
      aspectRatio: 1.6,
      data: { name: 'delivered', value: 48210, max: 50219 },
      format: { notation: 'compact' },
    },
    style: { '--tc-color-1': '#2fb344' },
  })),
  seeded('Dial', () => ({
    title: 'Dial',
    note: 'startAngle -135 and angle 270 leave the bottom open, like a speedometer.',
    config: {
      type: gauge,
      ...common,
      aspectRatio: 1.6,
      data: { name: 'used', value: 410, max: 500 },
      startAngle: -135,
      angle: 270,
      thickness: 16,
      center: { value: '410 GB', label: 'of 500 GB' },
    },
    style: { '--tc-color-1': '#f59f00' },
  })),
  seeded('Nested rings', () => ({
    title: 'Nested rings',
    note: 'Three campaigns as concentric rings; the legend toggles each one.',
    config: {
      type: gauge,
      ...common,
      aspectRatio: 1.6,
      data: [
        { name: 'Email', value: 76 },
        { name: 'Social', value: 54 },
        { name: 'Ads', value: 31 },
      ],
      thickness: 10,
      center: false,
    },
  })),
  {
    title: 'Radial bar',
    note: 'Sign-ups by channel as bars around a center, all on one scale; names stand where the bars start.',
    config: {
      type: radialBar,
      ...common,
      aspectRatio: 1.6,
      data: [
        { name: 'Email', value: 1680 },
        { name: 'Search', value: 1240 },
        { name: 'Social', value: 860 },
        { name: 'Referral', value: 410 },
      ],
    },
  },
  seeded('Radar', () => ({
    title: 'Radar',
    note: 'Two series over six measures, filled, with polygon rings and a fixed max of 100.',
    config: {
      type: radar,
      ...common,
      aspectRatio: 1.6,
      data: {
        labels: ['Speed', 'Range', 'Comfort', 'Safety', 'Price', 'Design'],
        series: ['2025', '2026'].map((name) => ({
          name,
          values: Array.from({ length: 6 }, () => Math.round(35 + rnd() * 65)),
        })),
      },
      r: { max: 100 },
    },
  })),
  seeded('Radar, one series', () => ({
    title: 'Radar, one series',
    note: 'Ten budget health measures in one series: filled, with a dot on every value, a single color and no legend. Long spoke labels wrap onto two lines.',
    config: {
      type: radar,
      ...common,
      aspectRatio: 1.2,
      data: {
        labels: [
          'Samodzielność dochodowa',
          'Nadwyżka operacyjna',
          'Udział inwestycji',
          'Obciążenie długiem',
          'Prognoza dochodów',
          'Realizacja wydatków',
          'Pokrycie obsługi długu',
          'Sztywność wydatków',
          'Koszty administracji',
          'Samodzielność finansowa',
        ],
        series: [
          { name: 'Ocena', color: '#f59f00', values: [70, 100, 55, 90, 45, 75, 100, 45, 85, 30] },
        ],
      },
      r: { max: 100, show: false },
      points: true,
      legend: false,
    },
  })),
  seeded('Radar, circles', () => ({
    title: 'Radar, circles',
    note: "grid: 'circle', no fill and a dot on every value; the outline alone carries each series.",
    config: {
      type: radar,
      ...common,
      aspectRatio: 1.6,
      data: {
        labels: ['Uptime', 'Latency', 'Errors', 'Throughput', 'Cost'],
        series: ['API', 'Web', 'Jobs'].map((name) => ({
          name,
          values: Array.from({ length: 5 }, () => Math.round(20 + rnd() * 80)),
        })),
      },
      grid: 'circle',
      fill: false,
      points: true,
    },
  })),
  seeded('Parliament', () => ({
    title: 'Parliament',
    note: 'The Sejm of Poland after 2023: 460 seats on a hemicycle, five parties from the left in their colors, the total in the middle; center.label names it.',
    span: 2,
    config: {
      type: parliament,
      ...common,
      aspectRatio: 2.2,
      center: { label: 'seats' },
      data: [
        { name: 'PiS', seats: 194, color: '#263778' },
        { name: 'KO', seats: 157, color: '#f68f3c' },
        { name: 'Trzecia Droga', seats: 65, color: '#ffc62a' },
        { name: 'Lewica', seats: 26, color: '#8e2a7b' },
        { name: 'Konfederacja', seats: 18, color: '#1d3f8a' },
      ],
    },
  })),
  seeded('Treemap', () => ({
    title: 'Treemap',
    note: 'Disk usage by folder: three groups in their palette colors and two tiles of their own, values in compact bytes; names and values are written where they fit.',
    span: 2,
    config: {
      type: treemap,
      ...common,
      aspectRatio: 2.2,
      format: { style: 'unit', unit: 'gigabyte', notation: 'compact' },
      data: [
        {
          name: 'Media',
          children: [
            { name: 'Videos', value: 212 },
            { name: 'Photos', value: 96 },
            { name: 'Music', value: 41 },
          ],
        },
        {
          name: 'Projects',
          children: [
            { name: 'node_modules', value: 74 },
            { name: 'Builds', value: 38 },
            { name: 'Sources', value: 12 },
          ],
        },
        {
          name: 'System',
          children: [
            { name: 'Applications', value: 58 },
            { name: 'Caches', value: 27 },
          ],
        },
        { name: 'Downloads', value: 33 },
        { name: 'Documents', value: 9 },
      ],
    },
  })),
  seeded('Funnel', () => ({
    title: 'Funnel',
    note: 'A checkout from visit to purchase: every stage with its value and its share of the first one, in one color that deepens as the funnel narrows.',
    span: 2,
    config: {
      type: funnel,
      ...common,
      aspectRatio: 2.6,
      data: [
        { name: 'Visits', value: 48200 },
        { name: 'Product views', value: 31400 },
        { name: 'Added to cart', value: 12800 },
        { name: 'Checkout', value: 6900 },
        { name: 'Purchases', value: 4100 },
      ],
    },
  })),
  {
    title: 'Waterfall',
    note: 'From revenue to net profit: each change starts where the one before ended, totals stand on zero, and value labels write the changes with their sign.',
    span: 2,
    config: {
      type: waterfall,
      ...common,
      aspectRatio: 2.6,
      data: [
        { name: 'Revenue', value: 420, total: true },
        { name: 'Cost of goods', value: -168 },
        { name: 'Gross profit', total: true },
        { name: 'Salaries', value: -96 },
        { name: 'Marketing', value: -38 },
        { name: 'Grants', value: 24 },
        { name: 'Tax', value: -31 },
        { name: 'Net profit', total: true },
      ],
      valueLabels: true,
    },
  },
  seeded('Histogram', () => ({
    title: 'Histogram',
    note: 'Response times of 300 requests in milliseconds, sorted into bins on round edges: most are fast, and a long tail runs to the right.',
    config: {
      type: histogram,
      ...common,
      data: Array.from({ length: 300 }, () => Math.round(80 - Math.log(1 - rnd()) * 90)),
      bins: 14,
      name: 'Requests',
    },
  })),
  {
    title: 'Bump',
    note: 'Four plans ranked by revenue: one stops, one comes in late and takes the lead. Each line is named where it ends.',
    config: {
      type: bump,
      ...common,
      data: {
        labels: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6'],
        series: [
          { name: 'Starter', values: [48, 44, 37, 29, null, null] },
          { name: 'Team', values: [40, 52, 61, 66, 70, 74] },
          { name: 'Business', values: [31, 39, 58, 72, 78, 83] },
          { name: 'Enterprise', values: [null, null, 34, 69, 91, 118] },
        ],
      },
    },
  },
  {
    title: 'Slope',
    note: 'Two years side by side: a line per browser, with its share at both ends and the change after its name. Names of lines that end close together are moved apart.',
    config: {
      type: slope,
      ...common,
      data: {
        labels: ['2019', '2024'],
        series: [
          { name: 'Chrome', values: [58, 65] },
          { name: 'Safari', values: [17, 19] },
          { name: 'Firefox', values: [9, 3] },
          { name: 'Edge', values: [4, 5] },
        ],
      },
      y: { format: (value: number) => `${value}%` },
      change: { format: (value: number) => `${value} pts` },
    },
  },
  seeded('Percentage bar', () => ({
    title: 'Percentage bar',
    note: 'Invoices by status as one strip: each segment as wide as its share, in pinned colors, with the legend below toggling them.',
    config: {
      type: percentageBar,
      ...common,
      height: 14,
      data: [
        { name: 'Paid', value: 412, color: 'var(--tc-color-6)' },
        { name: 'Open', value: 164 },
        { name: 'Draft', value: 73, color: 'var(--tc-text-muted)' },
        { name: 'Overdue', value: 38, color: 'var(--tc-color-8)' },
      ],
    },
  })),
  seeded('Waffle', () => ({
    title: 'Waffle',
    note: 'Sessions by browser as a hundred cells, one for each percent: rows fill from the foot, so 58 is five rows and eight more.',
    config: {
      type: waffle,
      ...common,
      data: [
        { name: 'Chrome', value: 58 },
        { name: 'Safari', value: 24 },
        { name: 'Firefox', value: 9 },
        { name: 'Edge', value: 6 },
        { name: 'Other', value: 3 },
      ],
      format: (value: number) => `${value}%`,
    },
  })),
  seeded('Sankey', () => ({
    title: 'Sankey',
    note: 'A city budget in Polish: six sources into three groups into two totals, values in mln zł (pl-PL, compact currency); the three colored group nodes make the legend.',
    span: 2,
    config: {
      type: sankey,
      ...common,
      locale: 'pl-PL',
      aspectRatio: 2.4,
      format: {
        style: 'currency',
        currency: 'PLN',
        notation: 'compact',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      },
      data: {
        nodes: [
          { name: 'Dochody własne', color: '#206bc4' },
          { name: 'Transfery z państwa', color: '#2fb344' },
          { name: 'Środki UE / inne', color: '#f59f00' },
        ],
        links: [
          ['PIT (udział)', 'Dochody własne', 53.7],
          ['Podatki lokalne', 'Dochody własne', 13.42],
          ['Opłaty i dochody z majątku', 'Dochody własne', 7.05],
          ['Subwencja ogólna', 'Transfery z państwa', 11.64],
          ['Dotacje celowe', 'Transfery z państwa', 11.38],
          ['Inne', 'Środki UE / inne', 7.82],
          ['Dochody własne', 'Dochody bieżące', 74.17],
          ['Transfery z państwa', 'Dochody bieżące', 23.02],
          ['Środki UE / inne', 'Dochody bieżące', 1.88],
          ['Środki UE / inne', 'Dochody majątkowe', 5.94],
        ].map(([from, to, value]) => ({ from, to, value: (value as number) * 1_000_000 })),
      },
    },
  })),
  seeded('Thin ring', () => ({
    title: 'Thin ring',
    note: 'innerRadius 0.85, no gap, no rounded corners, single value vs. rest.',
    config: {
      type: donut,
      ...common,
      aspectRatio: 1.6,
      data: [
        { name: 'Used', value: 73, color: '#066fd1' },
        { name: 'Free', value: 27, color: '#e6e7e9' },
      ],
      innerRadius: 0.85,
      gap: 0,
      cornerRadius: 0,
      center: { value: '73%', label: 'disk used' },
      legend: false,
    },
  })),
  seeded('Pie, many slices', () => ({
    title: 'Pie, many slices',
    note: 'Eight slices with a 3px gap, starting at 90°.',
    config: {
      type: pie,
      ...common,
      aspectRatio: 1.6,
      data: ['Direct', 'Search', 'Social', 'Referral', 'Email', 'Ads', 'Affiliates', 'Other'].map(
        (name, i) => ({
          name,
          value: Math.round(900 / (i + 1)),
        }),
      ),
      gap: 3,
      startAngle: 90,
    },
  })),
  seeded('Bubbles', () => ({
    title: 'Bubbles',
    note: 'GDP vs. life expectancy, area-proportional bubbles, log x.',
    config: {
      type: scatter,
      ...common,
      data: {
        series: [
          {
            name: 'Europe',
            points: [
              { x: 52000, y: 83.2, size: 84, label: 'Germany' },
              { x: 45000, y: 82.5, size: 68, label: 'France' },
              { x: 38000, y: 78.4, size: 38, label: 'Poland' },
              { x: 33000, y: 83.6, size: 47, label: 'Spain' },
            ],
          },
          {
            name: 'Asia',
            points: [
              { x: 34000, y: 84.8, size: 125, label: 'Japan' },
              { x: 12500, y: 78.2, size: 1412, label: 'China' },
              { x: 2400, y: 70.8, size: 1420, label: 'India' },
              { x: 33000, y: 83.5, size: 52, label: 'South Korea' },
            ],
          },
          {
            name: 'Americas',
            points: [
              { x: 76000, y: 77.5, size: 335, label: 'United States' },
              { x: 9000, y: 75.9, size: 216, label: 'Brazil' },
              { x: 11000, y: 75.1, size: 128, label: 'Mexico' },
            ],
          },
        ],
      },
      x: { scale: 'log', format: { style: 'currency', currency: 'USD', notation: 'compact' } },
      y: { min: 65, max: 90, format: (v: number) => `${v} y` },
      size: { min: 6, max: 34 },
    },
    span: 2,
  })),
  seeded('Correlation', () => ({
    title: 'Correlation',
    note: 'Two dense point clouds, dots only.',
    config: {
      type: scatter,
      ...common,
      data: {
        series: [
          {
            name: 'Control',
            points: Array.from({ length: 60 }, () => ({ x: rnd() * 100, y: rnd() * 60 + 20 })),
          },
          {
            name: 'Treatment',
            points: Array.from({ length: 60 }, () => ({ x: rnd() * 100, y: rnd() * 40 + 50 })),
          },
        ],
      },
      radius: 3,
      x: { format: { maximumFractionDigits: 0 } },
      y: { format: { maximumFractionDigits: 0 } },
    },
  })),
  seeded('Minimal', () => ({
    title: 'Minimal',
    note: 'No axes, no grid, no legend, no tooltip: just the marks.',
    config: {
      type: area,
      ...common,
      data: {
        labels: days(40),
        series: [
          { name: 'A', values: walk(40, 50, 14) },
          { name: 'B', values: walk(40, 30, 10) },
        ],
      },
      x: { show: false },
      y: { show: false, grid: false },
      legend: false,
      tooltip: false,
      crosshair: false,
      padding: 4,
    },
  })),
  seeded('Styled with CSS', () => ({
    title: 'Styled with CSS',
    note: 'Dashed second series, thick stroke and custom palette via --tc-* variables.',
    config: {
      type: line,
      ...common,
      data: {
        labels: MONTHS,
        series: [
          { name: 'Actual', values: walk(12, 100, 30) },
          { name: 'Forecast', values: walk(12, 100, 30), class: 'is-forecast' },
        ],
      },
      curve: 'linear',
    },
    style: { '--tc-color-1': '#0ca678', '--tc-color-2': '#0ca678', '--tc-stroke-width': '3px' },
    class: 'gallery-styled',
  })),
  seeded('Dark card', () => ({
    title: 'Dark card',
    note: 'A [data-theme="dark"] subtree inside the light page.',
    config: {
      type: bar,
      ...common,
      data: {
        labels: WEEKDAYS,
        series: [
          { name: 'Desktop', values: walk(7, 400, 120) },
          { name: 'Mobile', values: walk(7, 300, 100) },
        ],
      },
      stacked: true,
    },
    class: 'gallery-dark',
  })),
  seeded('Polish locale', () => ({
    title: 'Polish locale',
    note: 'pl-PL numbers and dates on a time axis.',
    config: {
      type: line,
      ...common,
      locale: 'pl-PL',
      data: {
        labels: days(90, Date.UTC(2026, 0, 1)),
        series: [{ name: 'Sprzedaż', values: walk(90, 12500, 900) }],
      },
      x: { type: 'time', utc: true },
      y: { format: { style: 'currency', currency: 'PLN', maximumFractionDigits: 0 } },
      points: 'none',
      decimate: 45,
    },
  })),
  seeded('Hourly', () => ({
    title: 'Hourly',
    note: '48 hours of requests; hourly ticks show the date at midnight.',
    config: {
      type: area,
      ...common,
      data: {
        labels: Array.from({ length: 48 }, (_, i) => Date.UTC(2026, 8, 29, i)),
        series: [
          {
            name: 'Requests',
            values: Array.from({ length: 48 }, (_, i) =>
              Math.round(200 + 150 * Math.sin((i - 6) / 3.8) + rnd() * 40),
            ),
          },
        ],
      },
      x: { type: 'time', utc: true },
      curve: 'monotone',
      fill: 'solid',
    },
  })),
  seeded('Static', () => ({
    title: 'Static',
    note: 'animate: false, light tooltip with a custom footer: the sum.',
    config: {
      type: bar,
      ...common,
      data: {
        labels: QUARTERS,
        series: [
          { name: 'Hardware', values: [120, 135, 150, 170] },
          { name: 'Software', values: [80, 95, 110, 140] },
          { name: 'Services', values: [40, 45, 60, 75] },
        ],
      },
      stacked: true,
      animate: false,
      tooltip: {
        theme: 'light',
        footer: (hit: Hit) =>
          h(
            'div',
            { class: 'tc-tooltip-item' },
            h('span', { class: 'tc-tooltip-name' }, 'Total'),
            h(
              'span',
              { class: 'tc-tooltip-value' },
              String(hit.items.reduce((sum, item) => sum + (item.value ?? 0), 0)),
            ),
          ),
      },
    },
  })),
  seeded('Range bar', () => ({
    title: 'Range bar',
    note: 'A release roadmap on a time axis: one row per phase with a bar from its start to its end, and a line for today.',
    span: 2,
    config: {
      type: rangeBar,
      ...common,
      aspectRatio: 2.6,
      data: [
        { name: 'Research', from: '2026-01-05', to: '2026-02-10' },
        { name: 'Design', from: '2026-02-01', to: '2026-03-15' },
        { name: 'Development', from: '2026-03-01', to: '2026-05-20' },
        { name: 'Testing', from: '2026-05-01', to: '2026-06-10' },
        { name: 'Launch', from: '2026-06-10', to: '2026-06-24', color: 'var(--tc-color-6)' },
      ],
      x: { type: 'time', utc: true },
      annotations: [{ x: '2026-04-08', label: 'Today' }],
    },
  })),
]

const SPARKS: { name: string; value: string; config: Record<string, unknown> }[] = seeded(
  'sparkline tiles',
  () => [
    { name: 'Revenue', value: '$48.2K', config: { data: walk(20, 40, 10), variant: 'area' } },
    {
      name: 'Bounce rate',
      value: '31%',
      config: { data: walk(20, 30, 8), variant: 'line', markers: 'minmax' },
    },
    { name: 'Errors', value: '12', config: { data: walk(20, 8, 6), variant: 'bar' } },
    {
      name: 'Deploys',
      value: '9 / 12',
      config: { data: [1, 1, -1, 1, 0, 1, -1, 1, 1, 1, 0, -1, 1, 1, 1, 1], variant: 'tristate' },
    },
    {
      name: 'Latency',
      value: '184 ms',
      config: { data: walk(20, 180, 40), variant: 'line', curve: 'step' },
    },
  ],
)

export const galleryDemo: Demo = {
  id: 'gallery',
  title: 'Gallery',
  description:
    'Many datasets and configurations side by side, with fixed data so the page looks the same on every load.',
  mount(el) {
    el.classList.add('gallery')
    for (const item of ITEMS) {
      const card = document.createElement('figure')
      card.className = `gallery-item${item.class ? ` ${item.class}` : ''}${item.span === 2 ? ' gallery-wide' : ''}`
      // The library's tokens switch on [data-theme], the page's on the class.
      if (item.class?.includes('gallery-dark')) card.dataset.theme = 'dark'
      const caption = document.createElement('figcaption')
      caption.innerHTML = `<strong>${item.title}</strong> ${item.note}`
      const host = document.createElement('div')
      for (const [prop, value] of Object.entries(item.style ?? {}))
        host.style.setProperty(prop, value)
      card.append(caption, host)
      el.append(card)
      new Chart(host, { ...item.config, title: item.title } as ChartConfig<object>)
    }
    const tiles = document.createElement('div')
    tiles.className = 'gallery-item gallery-wide tiles'
    for (const spark of SPARKS) {
      const tile = document.createElement('div')
      tile.className = 'tile'
      tile.innerHTML = `<div class="tile-label">${spark.name}</div><div class="tile-value">${spark.value}</div>`
      const host = document.createElement('div')
      tile.append(host)
      tiles.append(tile)
      new Chart(host, {
        type: sparkline,
        height: 36,
        locale: 'en-US',
        title: spark.name,
        ...spark.config,
      } as ChartConfig<object>)
    }
    el.append(tiles)
  },
}
