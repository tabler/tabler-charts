import { line } from '@tabler/charts'
import { C, definePage } from '../page.ts'

/** A time of the day, as a UTC timestamp for a time axis. */
const at = (hour: number, minute = 0) => Date.UTC(2026, 5, 14, hour, minute)

/** A 24-hour clock time, `14:20`. */
const clock = (label: unknown) => {
  const d = new Date(label as number | Date)
  return `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')}`
}

/** Every 20 minutes from 12:00 to 20:40. */
const TIMES = Array.from({ length: 27 }, (_, i) => at(12, i * 20))

export default definePage({
  title: 'Mobile networks on match day',
  subtitle: 'Every 20 minutes, 12:00–21:00, with the match shaded',
  width: 760,
  config: {
    type: line,
    data: {
      labels: TIMES,
      series: [
        {
          name: 'Orange',
          values: [
            34, 22, 29, 14, 19, 8, 4.5, 2.5, 5, 4, 2, 0.5, 7, 7.5, 11, 15, 12, 27, 12, 16.5, 23.5,
            14, 17, 16.5, 17, 11.5, 41,
          ],
          color: 'var(--c-orange)',
        },
        {
          name: 'T-Mobile',
          values: [
            36.5, 31, 35, 27, 17, 11, 8, 6, 7.5, 5.5, 11, 7.5, 5.5, 19, 15, 20, 20, 33, 36, 37.5,
            37.5, 37.5, 37.5, 32, 37.5, 19, 16,
          ],
          color: C.rose,
        },
        {
          name: 'Play',
          values: [
            36.5, 32.5, 28, 31.5, 22, 10, 5, 3.5, 4, 6, 2.5, 0.5, 3, 4, 7, 16.5, 16.5, 28, 45, 33,
            38, 26.5, 30, 29, 38, 29.5, 18.5,
          ],
          color: C.violet,
        },
        {
          name: 'Plus',
          values: [
            5.5, 8, 6.5, 2.5, 2.5, 5.5, 0.5, 1.5, 1, 2, 5.5, 0, 3.5, 3.5, 3, 2.5, 4.5, 4, 5.3, 5, 6,
            5.5, 5.5, 9, 9, 6.5, 7,
          ],
          color: C.green,
        },
      ],
    },
    x: { type: 'time', utc: true, format: clock },
    y: { min: 0, max: 50 },
    annotations: [{ x: [at(14), at(16, 40)], label: 'Match window', color: C.teal }, { y: 5 }],
    curve: 'linear',
    points: 'all',
    pointRadius: 3,
    aspectRatio: 2.2,
  },
})
