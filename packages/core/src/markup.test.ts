import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { bareOption, readJson, readOption } from './markup.ts'

const read = (name: string, text: string) => readOption(name, text, 'owner', name)
const warn = vi.spyOn(console, 'warn')

beforeEach(() => {
  warn.mockReset()
})
afterEach(() => {
  vi.clearAllMocks()
})

describe('options all charts share', () => {
  test.each([
    ['legend', 'left', { position: 'left' }],
    ['legend', 'auto-left', { position: 'auto-left' }],
    ['legend', '{"position":"left","inside":true}', { position: 'left', inside: true }],
    ['legend', '', true],
    ['legend', 'false', false],
    ['tooltip', 'light', { theme: 'light' }],
    ['tooltip', 'dark', { theme: 'dark' }],
    ['valueLabels', 'all', { points: 'all' }],
    ['valueLabels', 'true', true],
    ['table', 'visible', 'visible'],
    ['patterns', 'auto', 'auto'],
    ['rtl', 'auto', 'auto'],
    ['crosshair', '{"value":true}', { value: true }],
    ['download', 'svg, png', ['svg', 'png']],
    ['download', '["csv"]', ['csv']],
    ['download', '{"formats":["svg"]}', { formats: ['svg'] }],
    ['download', '', true],
    ['height', 'container', 'container'],
    ['height', '200', 200],
    ['aspectRatio', '2.5', 2.5],
    // Text is text, whatever it spells.
    ['title', '2024', '2024'],
    ['description', 'true', 'true'],
    ['sync', '1', '1'],
    ['title', '', ''],
  ])('%s="%s"', (name, text, value) => {
    expect(read(name, text)).toEqual(value)
    expect(warn).not.toHaveBeenCalled()
  })

  test.each([
    ['legend', 'lewo'],
    ['legend', '{"position":'],
    ['legend', '["left"]'],
    ['legend', 'constructor'],
    ['width', 'abc'],
    ['width', ''],
    ['width', '{"a":1}'],
    ['download', 'svg pdf'],
    ['download', ','],
    ['animate', '{"a":1}'],
  ])('%s="%s" means nothing: a warning, and the default', (name, text) => {
    expect(read(name, text)).toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(1)
  })

  test('the warning names the attribute and what it takes, once', () => {
    for (let i = 0; i < 2; i++) readOption('table', 'shown', '<tabler-chart>', 'table')
    expect(warn.mock.calls).toEqual([
      ['<tabler-chart>: ignored table="shown". Use "true", "false", "visible", a JSON object.'],
    ])
  })
})

test('an option without a value is on, and one that takes text has none', () => {
  for (const name of ['stacked', 'zoom', 'legend', 'anything']) expect(bareOption(name)).toBe(true)
  for (const name of ['title', 'sync', 'targetName', 'name']) {
    expect(bareOption(name)).toBe('')
    expect(read(name, '')).toBe('')
  }
  expect(read('stacked', '')).toBe(true)
})

test('options of a chart type are read by what they look like', () => {
  const read = (text: string) => readOption('stacked', text, 'owner', 'data-tc-stacked')
  expect(['true', '', 'false', '3', '{"a":1}', '[1]', 'text'].map(read)).toEqual([
    true,
    true,
    false,
    3,
    { a: 1 },
    [1],
    'text',
  ])
  expect(() => read('{"a"')).toThrow(/^owner: invalid JSON in data-tc-stacked: /)
  expect(warn).not.toHaveBeenCalled()
})

test('readJson() says who reads it and from where', () => {
  expect(readJson('[1]', 'owner', 'the data')).toEqual([1])
  expect(() => readJson('{', 'owner', 'the data')).toThrow(/^owner: invalid JSON in the data: /)
})
