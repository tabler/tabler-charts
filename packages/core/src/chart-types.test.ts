/**
 * Every built-in chart type is registered by hand in several lists: its entry
 * point, the build entries, the size budgets, the framework adapters and the
 * docs. This test walks `types` and names what a type is missing, so a new
 * type cannot be half added.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { types } from './chart-types.ts'
import * as everything from './index.ts'

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8')
const tsdown = read('packages/core/tsdown.config.ts')
const pkg = JSON.parse(read('packages/core/package.json')) as { sideEffects: string[] }
const bundles = read('scripts/bundles.mjs')
const budgets = read('bundlewatch.config.cjs')
const adapters = {
  react: read('packages/react/src/index.ts'),
  vue: read('packages/vue/src/index.ts'),
}

/** The docs that list every type, with the names they list it by. */
const docs: [file: string, names: (name: string, ident: string) => string[]][] = [
  ['README.md', (_, ident) => [`\`${ident}\``]],
  ['packages/core/README.md', (_, ident) => [`\`${ident}\``]],
  ['packages/elements/README.md', (name) => [`\`${name}\``]],
  ['packages/react/README.md', (_, ident) => [`\`${componentName('react', ident)}\``]],
  ['packages/vue/README.md', (_, ident) => [`\`${componentName('vue', ident)}\``]],
  [
    'apps/docs/docs.html',
    (_, ident) => [`<td><code>${ident}</code>`, `, <code>${ident}</code></td>`],
  ],
]

/** The component an adapter makes for a type, e.g. `BarChart`. */
const componentName = (adapter: keyof typeof adapters, ident: string): string | undefined =>
  adapters[adapter].match(new RegExp(`chartComponent\\(\\s*${ident},\\s*'(\\w+)'`))?.[1]

/** Types that come with another type's entry point, by the name of that entry. */
const SHARED_ENTRY: Readonly<Record<string, string>> = { donut: 'pie' }

/** The name each type is exported under (`percentageBar` for `percentage-bar`). */
const exportName = (name: string): string => {
  const found = Object.entries(everything).find(([, value]) => value === types[name])
  return found?.[0] ?? `(no export of ${name})`
}

test('`types` has every chart type that @tabler/charts exports', () => {
  const isType = (value: unknown) =>
    typeof (value as { render?: unknown } | null)?.render === 'function' &&
    typeof (value as { name?: unknown }).name === 'string'
  const known = new Set<unknown>(Object.values(types))
  const exported = Object.entries(everything).filter(([, value]) => isType(value))
  expect(exported.length).toBeGreaterThan(0)
  expect(exported.filter(([, type]) => !known.has(type)).map(([name]) => name)).toEqual([])
})

describe.each(Object.keys(types))('built-in chart type %s', (name) => {
  const entry = SHARED_ENTRY[name] ?? name
  const ident = exportName(name)

  test('is exported from @tabler/charts', () => {
    expect(ident).not.toMatch(/^\(no export/)
  })

  test(`has its entry point, @tabler/charts/${entry}`, async () => {
    const module = (await import(`./${entry}.ts`)) as Record<string, unknown>
    expect(module[ident]).toBe(types[name])
    expect(tsdown).toContain(`'src/${entry}.ts'`)
  })

  test('an entry that registers a feature is listed as having side effects', () => {
    const source = readFileSync(new URL(`./${entry}.ts`, import.meta.url), 'utf8')
    if (!source.includes('register(')) return
    expect(pkg.sideEffects).toEqual(
      expect.arrayContaining([`./src/${entry}.ts`, `./dist/${entry}.js`, `./dist/${entry}.cjs`]),
    )
  })

  test.skipIf(name in SHARED_ENTRY)('has a size budget of its own', () => {
    expect(bundles).toContain(`export { ${ident} } from '\${DIST}${entry}.js'`)
    expect(budgets).toContain(`'.size/core-${entry}.js'`)
  })

  test.each(Object.keys(adapters))('has a component in the %s adapter', (adapter) => {
    expect(componentName(adapter as keyof typeof adapters, ident)).toBeDefined()
  })

  test.each(docs)('is listed in %s', (file, names) => {
    const text = read(file)
    expect(names(name, ident).filter((entry) => text.includes(entry))).not.toEqual([])
  })
})
