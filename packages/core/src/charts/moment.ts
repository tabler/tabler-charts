/** A day, a month or a year alone (ISO 8601), which JavaScript reads in UTC. */
const DAY = /^\d{4}(-\d\d){0,2}$/
/** Text that names its time zone: an offset or letters after the time, or UTC. */
const ZONED = /:\d.*([+-]\d|[a-z]{3}|z$)|gmt|utc/i

/**
 * A date as a timestamp: a `Date`, a timestamp, or text that `Date` reads;
 * `NaN` for anything else. Text without a time zone is a time on the clock of
 * the chart, local or UTC, so `'2026-01-01'` is the first of January on both.
 * (`Date` reads a day alone in UTC and a day with a time in local time.)
 */
export function toMs(value: string | number | Date, utc?: boolean): number {
  // Through Date, so timestamps out of its range are NaN too.
  const date = new Date(value)
  const ms = date.getTime()
  if (typeof value !== 'string' || Number.isNaN(ms)) return ms
  if (DAY.test(value)) {
    return utc
      ? ms
      : new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()).getTime()
  }
  if (!utc || ZONED.test(value)) return ms
  const read = Date.parse(value + (/^\d{4}-\d\d-\d\dT/.test(value) ? 'Z' : ' UTC'))
  return Number.isNaN(read) ? ms : read
}
