import { expect, test } from 'vitest'
import type { Chart } from '../chart.ts'
import { chartGroups } from './groups.ts'

const chart = (name: string) => ({ name }) as unknown as Chart<object>

test('charts find each other by name, in the order they joined', () => {
  const groups = chartGroups()
  const [a, b, c] = [chart('a'), chart('b'), chart('c')]
  const [inA, inB, inC] = [groups(a), groups(b), groups(c)]
  expect(inA.charts()).toEqual([])
  inA.join('x')
  inB.join('x')
  inC.join('y')
  expect(inB.charts()).toEqual([a, b])
  expect(inC.charts()).toEqual([c])
  inA.join('y')
  expect(inB.charts()).toEqual([b])
  expect(inA.charts()).toEqual([c, a])
  inA.join(undefined)
  expect(inA.charts()).toEqual([])
  inB.leave()
  inB.join('x')
  expect(inB.charts()).toEqual([b])
})

test('each plugin has groups of its own', () => {
  const [one, two] = [chartGroups()(chart('a')), chartGroups()(chart('b'))]
  one.join('x')
  two.join('x')
  expect(one.charts()).toHaveLength(1)
})
