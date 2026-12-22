import { histogram } from '@tabler/charts'
import { definePage } from '../page.ts'

// A made-up service: 400 requests, most of them fast, with a long tail. The
// values come from a fixed sequence, so the picture is the same on every run.
let seed = 20261222
const random = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}
const TIMES = Array.from({ length: 400 }, () => Math.round(80 - Math.log(1 - random()) * 70))

export default definePage({
  title: 'How long requests take',
  subtitle: 'Response time of 400 requests, milliseconds',
  width: 760,
  config: {
    type: histogram,
    data: TIMES,
    bins: 16,
    name: 'Requests',
    radius: 2,
    gap: 2,
    aspectRatio: 2,
  },
})
