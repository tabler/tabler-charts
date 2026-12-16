import { candlestick, treemap } from '@tabler/charts'
import { change, dashboard, daysFrom, last, num, shortDate } from '../dashboard.ts'
import { C } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up portfolio over forty trading days: its value as candles, and the
// holdings behind it.
const random = seeded(43)
const DAYS = daysFrom(Date.UTC(2026, 8, 7), 56).filter(
  (day) => ![0, 6].includes(new Date(day).getUTCDay()),
)
let price = 118_000
const candles = DAYS.map((x, i) => {
  const open = price
  const drift = i > 14 && i < 21 ? -1150 : 420
  const close = Math.round(open + drift + (random() - 0.5) * 2100)
  price = close
  return {
    x,
    open,
    close,
    high: Math.round(Math.max(open, close) + 150 + random() * 700),
    low: Math.round(Math.min(open, close) - 150 - random() * 700),
  }
})
const closes = candles.map((candle) => candle.close)
const start = candles[0]?.open as number
const gains = candles.map((candle) => candle.close - candle.open)
const best = Math.max(...gains)
const peak = closes.map((_, i) => Math.max(start, ...closes.slice(0, i + 1)))
const drawdown = closes.map((close, i) => (close / (peak[i] as number) - 1) * 100)
const dividends = [212, 148, 305, 226, 164, 331, 240, 171, 352, 268, 183, 374]
const usd = (value: number) => `$${num(value)}`
const total = last(closes)

const HOLDINGS: [group: string, color: string, items: [name: string, share: number][]][] = [
  [
    'Shares',
    C.blue,
    [
      ['World', 0.32],
      ['Tech', 0.18],
      ['Europe', 0.11],
    ],
  ],
  [
    'Bonds',
    C.teal,
    [
      ['Treasury', 0.15],
      ['Corporate', 0.08],
    ],
  ],
  [
    'Other',
    C.amber,
    [
      ['Gold', 0.08],
      ['Cash', 0.08],
    ],
  ],
]

export default dashboard({
  title: 'Investment portfolio',
  subtitle: '7 September to 30 October 2026',
  tiles: [
    {
      name: 'Portfolio value',
      value: usd(total),
      note: `${change(start, total)} since September 7`,
      trend: 'up',
      data: closes,
      color: C.blue,
    },
    {
      name: 'Daily result',
      value: `${last(gains) < 0 ? '−' : '+'}${usd(Math.abs(last(gains)))}`,
      note: `best day +${usd(best)}`,
      data: gains,
      variant: 'bar',
      color: C.teal,
    },
    {
      name: 'Below the peak',
      value: `${num(Math.abs(last(drawdown)), 1)}%`,
      note: `at most ${num(Math.abs(Math.min(...drawdown)), 1)}%`,
      data: drawdown,
      color: C.coral,
    },
    {
      name: 'Dividends, 12 months',
      value: usd(dividends.reduce((a, b) => a + b, 0)),
      note: `${usd(last(dividends))} in October`,
      data: dividends,
      variant: 'bar',
      color: C.amber,
    },
  ],
  main: {
    title: 'Value by day',
    config: {
      type: candlestick,
      data: candles,
      x: { type: 'time', utc: true, format: shortDate },
      y: {
        format: {
          style: 'currency',
          currency: 'USD',
          notation: 'compact',
          maximumFractionDigits: 1,
        },
      },
      annotations: [{ y: start, label: 'Start', color: C.slate }],
      maxCandleWidth: 9,
      aspectRatio: 1.95,
    },
    style: { '--tc-up-color': C.teal, '--tc-negative-color': C.coral },
  },
  side: {
    title: 'Holdings',
    config: {
      type: treemap,
      data: HOLDINGS.map(([name, color, items]) => ({
        name,
        color,
        children: items.map(([item, share]) => ({ name: item, value: Math.round(total * share) })),
      })),
      format: { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 0 },
      gap: 3,
      radius: 4,
    },
  },
  hover: { x: 0.45, y: 0.42 },
})
