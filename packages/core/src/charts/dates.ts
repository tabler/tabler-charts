import type { Locale } from '../format.ts'
import { formatDate } from '../format.ts'
import type { Label } from './cartesian.ts'
import { toMs } from './moment.ts'

/**
 * Formatter for date labels on a time axis (tooltips, tables, band axes):
 * the date, with the time of day when the labels span less than a few days.
 */
export function dateLabels(
  labels: readonly Label[],
  utc: boolean | undefined,
  locale: Locale,
): (label: Label) => string {
  const first = labels[0]
  const last = labels[labels.length - 1]
  const span =
    first !== undefined && last !== undefined ? Math.abs(toMs(last, utc) - toMs(first, utc)) : 0
  const withTime = span > 0 && span < 3 * 24 * 60 * 60 * 1000
  const fmt = formatDate(
    {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
      ...(utc ? { timeZone: 'UTC' } : {}),
    },
    locale,
  )
  return (label) => {
    const ms = toMs(label, utc)
    return Number.isFinite(ms) ? fmt(ms) : String(label)
  }
}

/**
 * Formatter for the labels of a category axis, which are shown as they are
 * written. A `Date` was not written as text at all: it reads as on a time axis.
 */
export function categoryLabels(
  labels: readonly Label[],
  utc: boolean | undefined,
  locale: Locale,
): (label: Label) => string {
  if (!labels.some((label) => label instanceof Date)) return String
  const date = dateLabels(labels, utc, locale)
  return (label) => (label instanceof Date ? date(label) : String(label))
}
