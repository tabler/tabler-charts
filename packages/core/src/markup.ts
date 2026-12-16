/**
 * Options written as text in HTML, for `<tabler-chart>` and the Bootstrap data
 * API. Not an entry of this package: both build it in, so it imports nothing
 * but types.
 */
import type { BaseOptions } from './chart.ts'
import type { DownloadFormat } from './plugins/download.ts'

/** The ways to write one option; `V` is what the option takes. */
interface Spelling<V> {
  /** Any text, whatever it spells: a title "2024" is not a number. */
  text?: true
  /** A number. */
  number?: true
  /** `"true"` (or nothing at all) and `"false"`. */
  flag?: true
  /** Words with a meaning of their own. */
  words?: Readonly<Record<string, V>>
  /** A list of these words, with spaces or commas between them. */
  list?: readonly string[]
  /** A JSON object. */
  object?: true
}

type Written = Required<Omit<BaseOptions, 'plugins'>>

const TEXT = { text: true } as const
const NUMBER = { number: true } as const
const FLAG = { flag: true } as const

/** Every option all charts share: a new one does not compile until it is listed. */
const SPELLINGS: { readonly [K in keyof Written]: Spelling<Written[K]> } = {
  width: NUMBER,
  height: { number: true, words: { container: 'container' } },
  aspectRatio: NUMBER,
  fontSize: NUMBER,
  title: TEXT,
  description: TEXT,
  class: TEXT,
  locale: TEXT,
  id: TEXT,
  sync: TEXT,
  rtl: { flag: true, words: { auto: 'auto' } },
  tooltip: {
    flag: true,
    words: { dark: { theme: 'dark' }, light: { theme: 'light' } },
    object: true,
  },
  crosshair: { flag: true, object: true },
  activePoints: FLAG,
  legend: {
    flag: true,
    words: {
      top: { position: 'top' },
      bottom: { position: 'bottom' },
      left: { position: 'left' },
      right: { position: 'right' },
      auto: { position: 'auto' },
      'auto-left': { position: 'auto-left' },
    },
    object: true,
  },
  animate: FLAG,
  patterns: { flag: true, words: { auto: 'auto' } },
  valueLabels: {
    flag: true,
    words: { last: { points: 'last' }, all: { points: 'all' } },
    object: true,
  },
  shapes: FLAG,
  table: { flag: true, words: { visible: 'visible' }, object: true },
  keyboard: FLAG,
  download: {
    flag: true,
    list: ['png', 'svg', 'jpeg', 'webp', 'csv'] satisfies DownloadFormat[],
    object: true,
  },
}

/** Parse JSON from markup; the error says who reads it (`owner`) and from where. */
export function readJson(text: string, owner: string, where: string): unknown {
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new SyntaxError(`${owner}: invalid JSON in ${where}: ${(error as Error).message}`)
  }
}

/** An option of a chart type, which is not known here: the value its text spells. */
function guess(text: string, owner: string, where: string): unknown {
  if (text === 'true' || text === '') return true
  if (text === 'false') return false
  if (Number.isFinite(Number(text))) return Number(text)
  return /^\s*[[{]/.test(text) ? readJson(text, owner, where) : text
}

/** What a known option's text means; `undefined` when it means nothing. */
function meaning(text: string, spelling: Spelling<unknown>): unknown {
  if (spelling.text) return text
  const value = text.trim()
  if (spelling.flag && (value === '' || value === 'true')) return true
  if (spelling.flag && value === 'false') return false
  if (spelling.number && value !== '' && Number.isFinite(Number(value))) return Number(value)
  if (spelling.words && Object.hasOwn(spelling.words, value)) return spelling.words[value]
  if (spelling.object && /^[[{]/.test(value)) {
    try {
      const json: unknown = JSON.parse(value)
      return Array.isArray(json) && !spelling.list ? undefined : json
    } catch {
      return undefined
    }
  }
  const items = value.split(/[\s,]+/).filter(Boolean)
  const { list } = spelling
  return list && items.length && items.every((item) => list.includes(item)) ? items : undefined
}

/** Warnings already given: an element reads its attributes again on every change. */
const warned = /* @__PURE__ */ new Set<string>()

/**
 * The value of option `name` written as `text` in the attribute `attribute`
 * of `owner`. Text that means nothing for an option all charts share gives a
 * warning and `undefined`, so the option keeps its default. Options of a
 * chart type are read by what they look like, and throw on broken JSON.
 */
export function readOption(name: string, text: string, owner: string, attribute: string): unknown {
  if (!Object.hasOwn(SPELLINGS, name)) return guess(text, owner, attribute)
  const spelling: Spelling<unknown> = SPELLINGS[name as keyof Written]
  const value = meaning(text, spelling)
  if (value !== undefined) return value
  const known = [
    ...(spelling.number ? ['a number'] : []),
    ...(spelling.flag ? ['"true"', '"false"'] : []),
    ...Object.keys(spelling.words ?? {}).map((word) => `"${word}"`),
    ...(spelling.list ? [`a list of ${spelling.list.join(', ')}`] : []),
    ...(spelling.object ? ['a JSON object'] : []),
  ]
  const message = `${owner}: ignored ${attribute}="${text}". Use ${known.join(', ')}.`
  if (!warned.has(message)) console.warn(message)
  warned.add(message)
  return undefined
}
