/** A zoom never turns a forecast (`dashFrom`) into actual figures, or the other way round. */
import { describe, expect, test } from 'vitest'
import { type ChartConfig, renderChart } from '../chart.ts'
import '../time.ts'
import '../zoom.ts'
import { area, bar, line } from '../index.ts'
import { findByClass } from '../test-utils.ts'

const names = ['a', 'b', 'c', 'd', 'e', 'f']
const days = names.map((_, i) => `2026-01-0${i + 1}`)

describe.each([
  ['names', names, undefined],
  ['days', days, { type: 'time' }],
] as const)('labels are %s', (_, labels, x) => {
  const render = (type: unknown, view?: object, series: object = {}) => {
    const { svg } = renderChart(
      {
        type,
        x,
        view,
        data: {
          labels,
          series: [{ name: 'A', values: [1, 2, 3, 4, 5, 6], dashFrom: labels[2], ...series }],
        },
      } as unknown as ChartConfig<object>,
      { width: 400, height: 200 },
      'f',
    )
    const count = (name: string) => findByClass(svg, name).length
    // The dash on the whole series, not on its dashed part alone.
    const whole = /--tc-series-dash:([^;]*)/.exec(
      String(
        findByClass(svg, 'tc-series')
          .map((node) => node.attrs.style)
          .join(';'),
      ),
    )?.[1]
    return { count, whole, svg }
  }

  test('a line is dashed after the label, all along past it and solid before it', () => {
    for (const dash of [undefined, 2]) {
      const look = (view?: object) => {
        const { count, whole } = render(line, view, { dash })
        return [count('tc-line'), count('tc-line-dashed'), whole]
      }
      const dashes = dash ? '2px' : '5 4'
      expect(look()).toEqual([2, 1, undefined])
      expect(look({ start: 1, end: 4 })).toEqual([2, 1, undefined])
      expect(look({ start: 3 })).toEqual([1, 0, dashes])
      expect(look({ start: 2 })).toEqual([1, 0, dashes])
      expect(look({ end: 1 })).toEqual([1, 0, undefined])
      expect(look({ end: 2 })).toEqual([1, 0, undefined])
    }
  })

  test('an area is hatched where the line is dashed', () => {
    const look = (view?: object) => {
      const { count, svg } = render(area, view)
      const masks = JSON.stringify(svg).split('"id":"f-hatch"').length - 1
      return [count('tc-area'), count('tc-area-forecast'), masks]
    }
    expect(look()).toEqual([2, 1, 1])
    expect(look({ start: 3 })).toEqual([1, 1, 1])
    expect(look({ end: 1 })).toEqual([1, 0, 0])
  })

  test('bars past the label are light, the first one in sight too', () => {
    const light = (view?: object) => render(bar, view).count('tc-bar-forecast')
    expect(light()).toBe(3)
    expect(light({ start: 3 })).toBe(3)
    expect(light({ start: 2 })).toBe(3)
    expect(light({ end: 2 })).toBe(0)
    expect(light({ end: 1 })).toBe(0)
  })
})

test('a dashFrom that is no label leaves the line and its dash alone', () => {
  const { svg } = renderChart(
    {
      type: line,
      data: {
        labels: names,
        series: [{ name: 'A', values: [1, 2, 3, 4, 5, 6], dashFrom: 'z', dash: 2 }],
      },
      view: { start: 1 },
    } as unknown as ChartConfig<object>,
    { width: 400, height: 200 },
    'f',
  )
  expect(findByClass(svg, 'tc-line')).toHaveLength(1)
  expect(JSON.stringify(svg)).toContain('2px')
})
