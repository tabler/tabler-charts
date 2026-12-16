import { describe, expect, test } from 'vitest'
import { estimateTextWidth } from '../layout.ts'
import { fit } from './fit.ts'

describe('fit()', () => {
  test('keeps a text that fits', () => {
    expect(fit('Revenue', 200, 12)).toBe('Revenue')
    expect(fit('', 0, 12)).toBe('')
  })

  test('cuts a text to the width, with an ellipsis and no space before it', () => {
    const text = 'Wages from a long source name'
    for (let width = 30; width < estimateTextWidth(text, 12); width += 3) {
      const cut = fit(text, width, 12)
      expect(cut).toMatch(/\S…$/)
      expect(text.startsWith(cut.slice(0, -1))).toBe(true)
      expect(estimateTextWidth(cut, 12)).toBeLessThanOrEqual(width)
    }
  })

  test('cuts between characters, never inside an emoji', () => {
    for (let width = 0; width < 200; width++) {
      expect(fit('😀🚀🎉🌍🔥💡', width, 12)).not.toMatch(/\p{Surrogate}/u)
    }
  })

  test('gives nothing when not even a few letters fit', () => {
    expect(fit('Revenue', 8, 12)).toBe('')
    expect(fit('Revenue', 0, 12)).toBe('')
  })
})
