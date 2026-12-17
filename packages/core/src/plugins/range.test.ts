import { describe, expect, test } from 'vitest'
import { mapRange, type Range } from './range.ts'

const year = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const day = (month: number, date: number) => Date.UTC(2026, month - 1, date)
const months = year.map((_, i) => day(i + 1, 1))
const days = Array.from({ length: 365 }, (_, i) => day(1, 1 + i))

describe('a range in the categories of another chart', () => {
  test.each<[string, string[], Range, string[], Range | undefined]>([
    ['the same labels', year, [2, 5], year, [2, 5]],
    ['the start is missing', year, [2, 7], year.slice(6), [0, 1]],
    ['the end is missing', year, [5, 8], year.slice(0, 7), [5, 6]],
    ['both ends are missing', year, [1, 10], ['Apr', 'May'], [0, 1]],
    ['nothing of the range is there', year, [0, 2], year.slice(6), undefined],
    ['another order', ['a', 'b', 'c'], [0, 1], ['c', 'b', 'a'], [1, 2]],
    ['no label in common: the same places', year, [3, 5], ['a', 'b', 'c', 'd', 'e'], [3, 4]],
    [
      'a name used twice stays in its place',
      [...year, ...year],
      [13, 15],
      [...year, ...year],
      [13, 15],
    ],
    ['no categories', year, [3, 5], [], undefined],
  ])('names: %s', (_, source, range, target, expected) => {
    expect(mapRange(source, range, target, false)).toEqual(expected)
  })

  test.each<[string, number[], Range, number[], Range | undefined]>([
    ['months to days', months, [2, 5], days, [59, 151]],
    ['days to the closest months', days, [91, 273], months, [3, 9]],
    ['a few days to one month', days, [4, 9], months, [0, 0]],
    ['the last days of the year to its last month', days, [350, 364], months, [11, 11]],
    ['part of the range is there', months, [2, 7], months.slice(6), [0, 1]],
    ['all before', months, [0, 2], months.slice(6), undefined],
    ['all after', months, [8, 11], months.slice(0, 4), undefined],
    ['a single date', days, [0, 364], [day(5, 1)], [0, 0]],
    ['no dates', days, [4, 9], [], undefined],
  ])('time: %s', (_, source, range, target, expected) => {
    expect(mapRange(source, range, target, true)).toEqual(expected)
  })
})
