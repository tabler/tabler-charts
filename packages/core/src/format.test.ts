import { describe, expect, test } from 'vitest'
import {
  formatDate,
  formatDetail,
  formatNumber,
  formatTicks,
  getDateFormat,
  getNumberFormat,
  type NumberFormat,
  stepPrecision,
} from './format.ts'
import { tickStep, ticks } from './scales/ticks.ts'

/** Non-breaking spaces used by Intl as group and currency separators. */
const nbsp = (value: string) => value.replace(/ /g, ' ')

describe('formatNumber()', () => {
  test('uses Intl with the given locale', () => {
    expect(formatNumber(undefined, 'en-US')(1234567.891)).toBe('1,234,567.891')
    expect(formatNumber(undefined, 'de-DE')(1234.5)).toBe('1.234,5')
    expect(formatNumber(undefined, 'pl-PL')(12345.5)).toBe(nbsp('12 345,5'))
  })

  test('supports currency, percent and compact notation', () => {
    expect(formatNumber({ style: 'currency', currency: 'USD' }, 'en-US')(1234.5)).toBe('$1,234.50')
    expect(formatNumber({ style: 'currency', currency: 'PLN' }, 'pl-PL')(1234.5)).toBe(
      nbsp('1234,50 zł'),
    )
    expect(formatNumber({ style: 'percent' }, 'en-US')(0.256)).toBe('26%')
    expect(formatNumber({ notation: 'compact' }, 'en-US')(1_250_000)).toBe('1.3M')
  })

  test('passes custom functions through', () => {
    const fn = (v: number) => `${v} pts`
    expect(formatNumber(fn)).toBe(fn)
  })

  test('never prints negative zero', () => {
    expect(formatNumber(undefined, 'en-US')(-0)).toBe('0')
  })
})

describe('stepPrecision()', () => {
  test('returns the fraction digits needed for a step', () => {
    expect(stepPrecision(100)).toBe(0)
    expect(stepPrecision(1)).toBe(0)
    expect(stepPrecision(0.5)).toBe(1)
    expect(stepPrecision(0.2)).toBe(1)
    expect(stepPrecision(0.1)).toBe(1)
    expect(stepPrecision(0.05)).toBe(2)
    expect(stepPrecision(0.001)).toBe(3)
    expect(stepPrecision(-0.1)).toBe(1)
  })

  test('handles degenerate steps', () => {
    expect(stepPrecision(0)).toBe(0)
    expect(stepPrecision(Number.NaN)).toBe(0)
  })
})

describe('formatTicks()', () => {
  const axis = (start: number, stop: number, count: number, format?: NumberFormat) => {
    const fmt = formatTicks(tickStep(start, stop, count), format, 'en-US')
    return ticks(start, stop, count).map(fmt)
  }

  test('gives every tick the same precision', () => {
    expect(axis(0, 1, 2)).toEqual(['0.0', '0.5', '1.0'])
    expect(axis(0, 100, 5)).toEqual(['0', '20', '40', '60', '80', '100'])
    expect(axis(0, 0.1, 2)).toEqual(['0.00', '0.05', '0.10'])
  })

  test('adjusts precision for percentages', () => {
    expect(axis(0, 1, 4, { style: 'percent' })).toEqual(['0%', '20%', '40%', '60%', '80%', '100%'])
    expect(axis(0, 0.01, 2, { style: 'percent' })).toEqual(['0.0%', '0.5%', '1.0%'])
  })

  test('keeps user precision and compact notation', () => {
    expect(formatTicks(0.5, { maximumFractionDigits: 0 }, 'en-US')(1.5)).toBe('2')
    expect(formatTicks(500_000, { notation: 'compact' }, 'en-US')(1_500_000)).toBe('1.5M')
  })

  test('compact ticks keep the digits that tell them apart', () => {
    const compact = { notation: 'compact' } as const
    expect(axis(10_000, 11_000, 5, compact)).toEqual([
      '10K',
      '10.2K',
      '10.4K',
      '10.6K',
      '10.8K',
      '11K',
    ])
    expect(axis(1_000_000, 1_001_000, 2, compact)).toEqual(['1M', '1.0005M', '1.001M'])
    // Axes that were right stay as they are.
    expect(axis(0, 2_000_000, 4, compact)).toEqual(['0', '500K', '1M', '1.5M', '2M'])
    expect(axis(-1000, 1000, 4, compact)).toEqual(['-1K', '-500', '0', '500', '1K'])
    // Digits the page asks for win.
    expect(axis(10_000, 10_400, 2, { ...compact, maximumFractionDigits: 0 })).toEqual([
      '10K',
      '10K',
      '10K',
    ])
  })

  test('two neighbouring ticks never read the same, in any built-in notation', () => {
    const formats: NumberFormat[] = [
      {},
      { notation: 'compact' },
      { notation: 'compact', compactSymbols: true },
      { notation: 'compact', style: 'currency', currency: 'USD' },
      { notation: 'compact', style: 'percent' },
      { compactSymbols: ['k', 'M'], prefix: '~', suffix: '/h' },
    ]
    for (const format of formats)
      for (const from of [-12_345_678, -990, 0, 0.5, 980, 10_100, 99_700, 1_234_500, 8.1e9])
        for (const span of [0.004, 0.7, 13, 420, 60_000, 3.3e6])
          for (const locale of ['en-US', 'pl-PL', 'ja-JP', 'hi-IN']) {
            if (Math.abs(from) / span > 1e9) continue
            const fmt = formatTicks(tickStep(from, from + span, 5), format, locale)
            const labels = ticks(from, from + span, 5).map(fmt)
            expect(new Set(labels).size, `${locale} ${from} ${span} ${labels}`).toBe(labels.length)
          }
  })

  test('formats floating point noise around zero as zero', () => {
    expect(formatTicks(0.1, undefined, 'en-US')(-1e-17)).toBe('0.0')
  })

  test('passes custom functions through', () => {
    const fn = (v: number) => `#${v}`
    expect(formatTicks(1, fn)).toBe(fn)
  })
})

describe('formatDate()', () => {
  const date = new Date(Date.UTC(2026, 0, 5, 12))

  test('uses Intl with the given locale', () => {
    const opts = { month: 'short', day: 'numeric', timeZone: 'UTC' } as const
    expect(formatDate(opts, 'en-US')(date)).toBe('Jan 5')
    expect(formatDate(opts, 'pl-PL')(date)).toBe('5 sty')
  })

  test('accepts timestamps', () => {
    expect(formatDate({ year: 'numeric', timeZone: 'UTC' }, 'en-US')(date.getTime())).toBe('2026')
  })

  test('wraps custom functions to accept timestamps', () => {
    const fmt = formatDate((d) => d.toISOString().slice(0, 10))
    expect(fmt(date.getTime())).toBe('2026-01-05')
    expect(fmt(date)).toBe('2026-01-05')
  })
})

describe('Intl caches', () => {
  test('reuse instances for equal locale and options', () => {
    expect(getNumberFormat('en-US', { style: 'percent' })).toBe(
      getNumberFormat('en-US', { style: 'percent' }),
    )
    expect(getNumberFormat('en-US')).not.toBe(getNumberFormat('de-DE'))
    expect(getDateFormat('en-US', { year: 'numeric' })).toBe(
      getDateFormat('en-US', { year: 'numeric' }),
    )
  })
})

describe('formatDetail()', () => {
  test('compact formats keep three significant digits for single values', () => {
    const compact = { style: 'currency', currency: 'USD', notation: 'compact' } as const
    expect(formatNumber(compact, 'en-US')(24_812)).toBe('$25K')
    expect(formatDetail(compact, 'en-US')(24_812)).toBe('$24.8K')
    expect(formatDetail(compact, 'en-US')(1_410_000_000)).toBe('$1.41B')
  })

  test('other formats, and compact ones with their own precision, stay as they are', () => {
    expect(formatDetail({ style: 'percent' }, 'en-US')(0.125)).toBe('13%')
    expect(formatDetail({ notation: 'compact', maximumFractionDigits: 0 }, 'en-US')(24_812)).toBe(
      '25K',
    )
    expect(formatDetail(undefined, 'en-US')(24_812)).toBe('24,812')
    expect(formatDetail((v) => `${v}!`, 'en-US')(3)).toBe('3!')
  })
})

describe('compactSymbols', () => {
  const symbols = { notation: 'compact', compactSymbols: ['k', 'M', 'G'] } as const

  test('writes its own suffixes, in the locale separators', () => {
    const en = formatNumber(symbols, 'en-US')
    expect([999, 1000, 1500, 1_100_000, 2_500_000_000].map(en)).toEqual([
      '999',
      '1k',
      '1.5k',
      '1.1M',
      '2.5G',
    ])
    expect(formatNumber(symbols, 'pl-PL')(1_100_000)).toBe('1,1M')
    expect(formatNumber({ compactSymbols: true }, 'pl-PL')(1000)).toBe('1K')
    expect(formatNumber({ compactSymbols: true }, 'de-DE')(2_500_000_000)).toBe('2,5B')
  })

  test('rounds like compact notation, into the next thousand', () => {
    const en = formatNumber(symbols, 'en-US')
    expect([1250, 12_500, 125_400, 999_950, 0.123].map(en)).toEqual([
      '1.3k',
      '13k',
      '125k',
      '1M',
      '0.12',
    ])
  })

  test('keeps the last suffix for larger numbers', () => {
    expect(formatNumber(symbols, 'en-US')(1.5e12)).toBe('1,500G')
  })

  test('puts the suffix after the digits: signs and currencies stay around them', () => {
    expect(formatNumber(symbols, 'en-US')(-1500)).toBe('-1.5k')
    expect(formatNumber({ ...symbols, style: 'currency', currency: 'USD' }, 'en-US')(25_000)).toBe(
      '$25k',
    )
    expect(
      formatNumber({ ...symbols, style: 'currency', currency: 'PLN' }, 'pl-PL')(1_100_000),
    ).toBe(nbsp('1,1M zł'))
  })

  test('respects digits of its own, and the detail format keeps three digits', () => {
    expect(formatNumber({ ...symbols, maximumFractionDigits: 2 }, 'en-US')(1_234_567)).toBe('1.23M')
    expect(formatDetail(symbols, 'en-US')(24_812)).toBe('24.8k')
    expect(formatTicks(500_000, symbols, 'en-US')(1_500_000)).toBe('1.5M')
  })

  test('leaves values that are not finite to Intl', () => {
    expect(formatNumber(symbols, 'en-US')(Number.POSITIVE_INFINITY)).toBe('∞')
    expect(formatNumber(symbols, 'en-US')(Number.NaN)).toBe('NaN')
  })

  test('`false` is plain Intl', () => {
    expect(formatNumber({ compactSymbols: false }, 'en-US')(1500)).toBe('1,500')
  })
})

describe('prefix and suffix', () => {
  test('go around the number, which keeps its value and locale', () => {
    expect(formatNumber({ suffix: 'K' }, 'en-US')(12)).toBe('12K')
    expect(formatNumber({ suffix: '%' }, 'en-US')(58)).toBe('58%')
    expect(formatNumber({ suffix: ' kW' }, 'de-DE')(1234.5)).toBe('1.234,5 kW')
    expect(formatNumber({ prefix: '$', suffix: ' / mo' }, 'en-US')(12)).toBe('$12 / mo')
  })

  test('the sign stays in front of the prefix', () => {
    const prefix = { prefix: '$' }
    expect(formatNumber(prefix, 'en-US')(-12)).toBe('-$12')
    expect(formatNumber(prefix, 'en-US')(-0)).toBe('$0')
    expect(formatNumber(prefix, 'sv-SE')(-12)).toBe('\u2212$12')
    expect(formatNumber(prefix, 'he-IL')(-12)).toBe('\u200e-$12')
    expect(formatNumber({ ...prefix, signDisplay: 'always' }, 'en-US')(12)).toBe('+$12')
  })

  test('are written as they are', () => {
    expect(formatNumber({ prefix: '$&', suffix: '$1' }, 'en-US')(5)).toBe('$&5$1')
  })

  test('work with currencies and compact notation', () => {
    const usd = { style: 'currency', currency: 'USD', suffix: ' / mo' } as const
    expect(formatNumber({ ...usd, maximumFractionDigits: 0 }, 'en-US')(-12)).toBe('-$12 / mo')
    expect(formatNumber({ compactSymbols: true, prefix: '~', suffix: ' km' }, 'en-US')(1500)).toBe(
      '~1.5K km',
    )
    expect(formatDetail({ notation: 'compact', suffix: ' km' }, 'en-US')(24_812)).toBe('24.8K km')
  })

  test('ticks keep the digits of their step', () => {
    const ticks = formatTicks(0.5, { suffix: ' s' }, 'en-US')
    expect([0, 0.5, 1].map(ticks)).toEqual(['0.0 s', '0.5 s', '1.0 s'])
  })
})
