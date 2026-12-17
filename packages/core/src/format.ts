/**
 * Number and date formatting built on `Intl` — locale aware, zero bytes of
 * locale data shipped.
 *
 * Formats are plain data (`Intl` options) or functions, so chart configs stay
 * serializable (JSON attributes, SSR). Pass an explicit `locale` when
 * rendering on the server, otherwise server and browser may disagree.
 */

/** Locale(s) passed to `Intl`; `undefined` uses the runtime default. */
export type Locale = string | readonly string[] | undefined

/** `Intl.NumberFormat` options, plus text of our own around the number. */
export interface NumberFormatOptions extends Intl.NumberFormatOptions {
  /**
   * Compact notation with these suffixes for thousands, millions, billions…
   * instead of the locale's words: `['k', 'M', 'G']` writes 1500 as "1.5k",
   * or "1,5k" in Polish, where the locale itself writes "1,5 tys.". `true`
   * stands for `['K', 'M', 'B', 'T']`. Larger numbers keep the last suffix.
   */
  compactSymbols?: boolean | readonly string[]
  /** Text before the number, after its minus sign: `'~'` writes -5 as "-~5". */
  prefix?: string
  /**
   * Text after the number, as it is: `'K'` writes 12 as "12K", `' kW'` as
   * "12 kW". The value is not scaled.
   */
  suffix?: string
}

/** Number format options or a custom formatter. */
export type NumberFormat = NumberFormatOptions | ((value: number) => string)

/** `Intl.DateTimeFormat` options or a custom formatter. */
export type DateFormat = Intl.DateTimeFormatOptions | ((value: Date) => string)

const MAX_CACHE = 64
const numberCache = /* @__PURE__ */ new Map<string, Intl.NumberFormat>()
const dateCache = /* @__PURE__ */ new Map<string, Intl.DateTimeFormat>()

function cached<T>(cache: Map<string, T>, key: string, create: () => T): T {
  let value = cache.get(key)
  if (value === undefined) {
    if (cache.size >= MAX_CACHE) cache.clear()
    value = create()
    cache.set(key, value)
  }
  return value
}

function cacheKey(locale: Locale, options: object): string {
  return `${JSON.stringify(locale ?? null)}|${JSON.stringify(options)}`
}

/** Shared, cached `Intl.NumberFormat` instance. */
export function getNumberFormat(
  locale?: Locale,
  options: Intl.NumberFormatOptions = {},
): Intl.NumberFormat {
  return cached(
    numberCache,
    cacheKey(locale, options),
    () => new Intl.NumberFormat(locale as string | string[] | undefined, options),
  )
}

/** Shared, cached `Intl.DateTimeFormat` instance. */
export function getDateFormat(
  locale?: Locale,
  options: Intl.DateTimeFormatOptions = {},
): Intl.DateTimeFormat {
  return cached(
    dateCache,
    cacheKey(locale, options),
    () => new Intl.DateTimeFormat(locale as string | string[] | undefined, options),
  )
}

/** Avoid `-0` rendering as "-0". */
const unsignedZero = (value: number): number => (value === 0 ? 0 : value)

/**
 * Create a number formatter.
 *
 * ```ts
 * formatNumber({ style: 'currency', currency: 'PLN' }, 'pl-PL')(1234.5) // "1234,50 zł"
 * ```
 */
export function formatNumber(format?: NumberFormat, locale?: Locale): (value: number) => string {
  if (typeof format === 'function') return format
  const { prefix = '', suffix = '', ...rest } = format ?? {}
  if (prefix || suffix) {
    const number = formatNumber(rest, locale)
    return (value) => number(value).replace(SIGN, (sign) => sign + prefix) + suffix
  }
  const { compactSymbols, ...options } = rest
  if (compactSymbols) {
    return formatCompact(compactSymbols === true ? SYMBOLS : compactSymbols, options, locale)
  }
  const nf = getNumberFormat(locale, options)
  return (value) => nf.format(unsignedZero(value))
}

/** The sign a number starts with, if any, with the direction marks of RTL locales. */
const SIGN = /^[\u061c\u200e\u200f]*[-+\u2212]?/

const SYMBOLS = ['K', 'M', 'B', 'T']

/**
 * Compact notation with the given suffixes: the value divided by its power
 * of a thousand, formatted by `Intl` (separators, currency, sign) with the
 * suffix after the digits. Without digits of its own it rounds like `Intl`'s
 * compact notation: two significant digits below 10, whole numbers above.
 */
function formatCompact(
  symbols: readonly string[],
  // `notation` and `compactDisplay` are taken out: the suffixes replace them.
  { notation, compactDisplay, ...options }: Intl.NumberFormatOptions,
  locale: Locale,
): (value: number) => string {
  const own = digitsOf(options)
  const small = getNumberFormat(locale, own ? options : { ...options, maximumSignificantDigits: 2 })
  const large = own ? small : getNumberFormat(locale, { ...options, maximumFractionDigits: 0 })
  return (value) => {
    for (let exp = 0; ; exp++) {
      const scaled = unsignedZero(value / 1000 ** exp)
      const parts = (Math.abs(scaled) < 10 ? small : large).formatToParts(scaled)
      let digits = ''
      let last: Intl.NumberFormatPart | undefined
      for (const part of parts) {
        if (part.type === 'integer') digits += part.value
        if (part.type === 'integer' || part.type === 'fraction') last = part
      }
      // Four digits or more: a thousand times smaller, with the next suffix
      // (so 999 950 rounds up to "1M", not "1000K").
      if (digits.length < 4 || exp >= symbols.length) {
        if (exp && last) last.value += symbols[exp - 1]
        return parts.map((part) => part.value).join('')
      }
    }
  }
}

/** Whether number options write compact numbers ("25K"). */
const compactOf = (o: NumberFormatOptions): boolean =>
  o.notation === 'compact' || !!o.compactSymbols

/** Whether number options set their digits (fraction or significant). */
const digitsOf = (o: Intl.NumberFormatOptions): boolean =>
  (o.minimumFractionDigits ??
    o.maximumFractionDigits ??
    o.minimumSignificantDigits ??
    o.maximumSignificantDigits) !== undefined

/**
 * A formatter for values read one at a time (tooltips, data tables) in an
 * axis format. Compact notation suits ticks ("$25K") but hides the
 * difference between values: unless the format sets its own precision, it
 * keeps three significant digits ("$24.8K").
 */
export function formatDetail(format?: NumberFormat, locale?: Locale): (value: number) => string {
  return formatNumber(
    typeof format === 'object' && compactOf(format) && !digitsOf(format)
      ? { ...format, maximumSignificantDigits: 3 }
      : format,
    locale,
  )
}
/**
 * Number of fraction digits needed to tell apart ticks `step` apart,
 * e.g. `1 → 0`, `0.2 → 1`, `0.05 → 2`.
 */
export function stepPrecision(step: number): number {
  const abs = Math.abs(step)
  if (!Number.isFinite(abs) || abs === 0) return 0
  return Math.max(0, -Math.floor(Math.log10(abs) + 1e-9))
}

/** Power of ten a number starts at: `3` for 1000 to 9999. */
const magnitude = (value: number): number => Math.floor(Math.log10(Math.abs(value)) + 1e-9)

/**
 * Create a formatter for axis ticks `step` apart. Unless `format` sets its
 * own precision, every tick gets the same number of fraction digits, derived
 * from the step (`0, 0.5, 1` → `0.0, 0.5, 1.0`). Compact numbers get the
 * digits that tell two ticks apart, and no more (`10K, 10.2K, 10.4K`).
 */
export function formatTicks(
  step: number,
  format?: NumberFormat,
  locale?: Locale,
): (value: number) => string {
  if (typeof format === 'function') return format
  const options = format ?? {}
  if (compactOf(options) && !digitsOf(options) && step) {
    // Down to the digit the step changes; three at least, like a value read alone.
    // (One formatter per count of digits: an axis has a few, the pointer reads it often.)
    const formats = new Map<number, (value: number) => string>()
    return (value) => {
      const digits = value ? magnitude(value) - magnitude(step) + 1 : 0
      const maximumSignificantDigits = Math.min(21, Math.max(3, digits || 0))
      let format = formats.get(maximumSignificantDigits)
      if (!format) {
        format = formatNumber({ ...options, maximumSignificantDigits }, locale)
        formats.set(maximumSignificantDigits, format)
      }
      return format(value)
    }
  }
  if (digitsOf(options) || (options.notation ?? 'standard') !== 'standard') {
    return formatNumber(options, locale)
  }

  let digits = stepPrecision(step)
  if (options.style === 'percent') digits = Math.max(0, digits - 2)
  const fmt = formatNumber(
    { ...options, minimumFractionDigits: digits, maximumFractionDigits: digits },
    locale,
  )
  // Values within floating point noise of zero (e.g. 1e-17) print as zero.
  const epsilon = Math.abs(step) * 1e-9
  return (value) => fmt(Math.abs(value) < epsilon ? 0 : value)
}

/**
 * Create a date formatter accepting `Date` objects or timestamps.
 *
 * ```ts
 * formatDate({ month: 'short', day: 'numeric' }, 'en-US')(new Date(2026, 0, 5)) // "Jan 5"
 * ```
 */
export function formatDate(format?: DateFormat, locale?: Locale): (value: Date | number) => string {
  if (typeof format === 'function') {
    return (value) => format(typeof value === 'number' ? new Date(value) : value)
  }
  const df = getDateFormat(locale, format)
  return (value) => df.format(value)
}
