import { describe, expect, test } from 'vitest'
import { slide } from './slide.ts'

const even = Array.from({ length: 20 }, (_, i) => i)
/** Days 0 to 9, a gap, and days 100 to 109. */
const gap = [...even.slice(0, 10), ...even.slice(0, 10).map((i) => 100 + i)]

describe('moving a range along its axis', () => {
  test.each<[string, number[], [number, number], number, number, [number, number]]>([
    ['evenly spaced: by whole categories', even, [4, 8], 3, 1, [7, 11]],
    ['a small move rounds', even, [4, 8], 0.4, 1, [4, 8]],
    ['stops at the end', even, [4, 8], 50, 1, [15, 19]],
    ['stops at the start', even, [4, 8], -50, 1, [0, 4]],
    ['before the gap', gap, [0, 3], 4, 1, [4, 7]],
    ['into the gap: fewer categories', gap, [4, 8], 4, 1, [8, 9]],
    ['in the gap: the closest side, not both', gap, [4, 8], 20, 1, [8, 9]],
    ['in the gap, closer to its end', gap, [4, 8], 85, 1, [10, 11]],
    ['past the gap: its length again', gap, [4, 8], 98, 1, [12, 16]],
    ['a range over the gap moves with both its ends', gap, [8, 11], 2, 1, [9, 13]],
    ['the smallest range grows on the closer side', gap, [5, 9], 10, 3, [6, 9]],
    ['one category', gap, [2, 2], 3, 0, [5, 5]],
    ['a single category in all', [5], [0, 0], 3, 1, [0, 0]],
    ['the same time twice', [0, 1, 1, 2, 3], [0, 1], 2, 1, [3, 4]],
  ])('%s', (_, places, range, by, least, expected) => {
    const { start, end } = slide(places, range, by, least)
    expect([start, end]).toEqual(expected)
  })

  test('small steps add up, also through a gap', () => {
    let at = slide(gap, [2, 5], 0, 1)
    for (let i = 0; i < 400; i++) at = slide(gap, [at.a, at.b], 0.25, 1)
    expect([at.start, at.end]).toEqual([12, 15])
  })
})
