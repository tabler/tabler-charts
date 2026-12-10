import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, resolveLegend, resolveSize } from '../chart.ts'
import { chartInteraction, findByClass, tableOf } from '../test-utils.ts'
import { type BulletOptions, bullet } from './bullet.ts'

const size = { width: 200, height: 16 }
const base: ChartConfig<BulletOptions> = {
  type: bullet,
  data: { name: 'Ease of use', value: 88, target: 62 },
  id: 'b',
  locale: 'en-US',
}

const render = (config: Partial<ChartConfig<BulletOptions>> = {}, at = size) =>
  buildChart(bullet.clean?.({ ...base, ...config }) as ChartConfig<BulletOptions>, at, 'b')

const num = (v: unknown) => Number(v)

describe('bullet', () => {
  test('draws the track, the bar as long as its value and the target across them', () => {
    const node = render()
    expect(node.attrs.class).toBe('tc-chart tc-chart-bullet')
    const [track] = findByClass(node, 'tc-bullet-track')
    const [bar] = findByClass(node, 'tc-bullet-bar')
    const [target] = findByClass(node, 'tc-bullet-target')
    expect([num(track?.attrs.x), num(track?.attrs.width)]).toEqual([0, 200])
    expect([num(bar?.attrs.x), num(bar?.attrs.width)]).toEqual([0, 176])
    // A round bar, 8 pixels thick, in the middle of the strip.
    expect([num(bar?.attrs.y), num(bar?.attrs.height), num(bar?.attrs.rx)]).toEqual([4, 8, 4])
    expect(num(target?.attrs.x1)).toBe(124)
    // The target line reaches past the bar on both sides.
    expect([num(target?.attrs.y1), num(target?.attrs.y2)]).toEqual([0, 16])
  })

  test('takes a number, clamps to 0…max and grows from the right right to left', () => {
    const node = render({ data: 150, max: 200 })
    expect(num(findByClass(node, 'tc-bullet-bar')[0]?.attrs.width)).toBe(150)
    expect(findByClass(node, 'tc-bullet-target')).toHaveLength(0)
    expect(num(findByClass(render({ data: 140 }), 'tc-bullet-bar')[0]?.attrs.width)).toBe(200)
    expect(findByClass(render({ data: -5 }), 'tc-bullet-bar')).toHaveLength(0)
    const rtl = render({ rtl: true })
    const bar = findByClass(rtl, 'tc-bullet-bar')[0]
    expect([num(bar?.attrs.x), num(bar?.attrs.width)]).toEqual([24, 176])
    expect(num(findByClass(rtl, 'tc-bullet-target')[0]?.attrs.x1)).toBe(76)
  })

  test('stacks several bars, each against its own max, with a legend', () => {
    const data = [
      { name: 'A', value: 50, target: 40 },
      { name: 'B', value: 5, max: 10 },
    ]
    const config = bullet.clean?.({ ...base, data }) as ChartConfig<BulletOptions>
    // Two rows of 16 pixels and the gap between them.
    expect(resolveSize(config as never, { width: 200 }).height).toBe(44)
    const node = render({ data }, { width: 200, height: 44 })
    const bars = findByClass(node, 'tc-bullet-bar')
    expect(bars.map((b) => [num(b.attrs.y), num(b.attrs.width)])).toEqual([
      [4, 100],
      [32, 100],
    ])
    expect(resolveLegend(config).items.map((i) => i.name)).toEqual(['A', 'B'])
    expect(findByClass(render({ data }, { width: 200, height: 44 }), 'tc-series')).toHaveLength(2)
  })

  test('is as tall as its bars unless a height or an aspect ratio is set', () => {
    const cleaned = (config: object) =>
      bullet.clean?.({ ...base, ...config }) as { height?: number }
    expect(resolveSize(cleaned({}), { width: 400 })).toEqual({ width: 400, height: 16 })
    expect(resolveSize(cleaned({ thickness: 12 }), { width: 400 }).height).toBe(20)
    expect(resolveSize(cleaned({ height: 40 }), { width: 400 }).height).toBe(40)
    expect(resolveSize(cleaned({ aspectRatio: 10 }), { width: 400 }).height).toBe(40)
  })

  test('hovering a bar shows its value and its target', () => {
    const cleaned = bullet.clean?.(base) as ChartConfig<BulletOptions>
    const hit = chartInteraction(cleaned, size, 'b').hitTest(50, 8)
    expect(hit?.title).toBe('Ease of use')
    expect(hit?.items.map((i) => [i.name, i.text])).toEqual([
      ['Ease of use', '88'],
      ['Target', '62'],
    ])
    expect(hit?.highlight?.kind).toBe('halo')
    expect(chartInteraction(cleaned, size, 'b').hitTest(-20, 8)).toBeNull()
  })

  test('data table, with the name of the targets', () => {
    const data = [
      { name: 'A', value: 50, target: 40 },
      { name: 'B', value: 5 },
    ]
    expect(tableOf({ ...base, data, targetName: 'Average' })).toEqual({
      columns: ['', 'Value', 'Average'],
      rows: [
        ['A', '50', '40'],
        ['B', '5', ''],
      ],
    })
  })

  test('cleans data that is not what the types say', () => {
    const junk = [{ name: 7, value: '12', target: 'x' }, null, { name: 'A', value: 3, target: 2 }]
    const cleaned = bullet.clean?.({ data: junk } as never) as BulletOptions
    expect(cleaned.data).toMatchObject([
      { name: '7', value: 0, target: undefined },
      { name: 'A', value: 3, target: 2 },
    ])
  })
})
