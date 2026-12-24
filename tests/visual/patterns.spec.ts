import { expect, type Page, test } from '@playwright/test'

/**
 * Pattern fills in the browser (sandbox.html): with `patterns: true` every
 * fill mark wears its slot's pattern and the legend swatches a CSS pattern;
 * with the default `'auto'` only in forced colors (emulated in Chromium),
 * where patterns use system colors; `false` never.
 */

/** The library as the sandbox page puts it on `window.tc`: what these tests call, and the chart types by name. */
type Sandbox = Record<string, unknown> & {
  Chart: new (el: Element, config: object) => object
  exportSVG(chart: object): string
}

async function build(page: Page, patterns: unknown) {
  await page.goto('/sandbox.html')
  await page.locator('body[data-ready]').waitFor({ state: 'attached' })
  return page.evaluate(async (patterns) => {
    const tc = (window as unknown as { tc: Sandbox }).tc
    const labels = ['Q1', 'Q2', 'Q3']
    const series = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ name: `S${i}`, values: [3 + i, 5, 4] }))
    const configs: [string, unknown][] = [
      ['bar', { labels, series: series(3) }],
      ['area', { labels, series: series(3) }],
      ['line', { labels, series: series(3) }],
      [
        'donut',
        [
          { name: 'A', value: 3 },
          { name: 'B', value: 5 },
        ],
      ],
      [
        'gauge',
        [
          { name: 'A', value: 30 },
          { name: 'B', value: 70 },
        ],
      ],
      [
        'scatter',
        {
          series: [
            { name: 'A', points: [{ x: 1, y: 2, size: 3 }] },
            { name: 'B', points: [{ x: 2, y: 1, size: 5 }] },
          ],
        },
      ],
      ['radar', { labels: ['a', 'b', 'c'], series: series(2) }],
    ]
    const out: Record<string, { fills: string[]; dashes: string[]; swatches: string[] }> = {}
    for (const [type, data] of configs) {
      const el = document.createElement('div')
      el.style.width = '360px'
      document.body.append(el)
      const options = patterns === undefined ? {} : { patterns }
      new tc.Chart(el, { type: tc[type], data, locale: 'en-US', ...options })
      const marks = el.querySelectorAll('.tc-bar, .tc-area, .tc-slice, .tc-gauge-arc, .tc-bubble')
      out[type] = {
        fills: [...new Set([...marks].map((m) => getComputedStyle(m).fill))],
        dashes: [...el.querySelectorAll('.tc-line')].map(
          (m) => getComputedStyle(m).strokeDasharray,
        ),
        swatches: [...el.querySelectorAll('.tc-legend-swatch')].map(
          (s) => getComputedStyle(s).backgroundImage,
        ),
      }
    }
    return out
  }, patterns)
}

const patterned = (fills: string[]) =>
  fills.length > 0 && fills.every((f) => /^url\("?#tc-\d+-pattern-[\w]+"?\)$/.test(f))

test('`true` wears patterns in every fill, dashes lines and patterns the swatches', async ({
  page,
}) => {
  const charts = await build(page, true)
  for (const [type, { fills, dashes, swatches }] of Object.entries(charts)) {
    if (type !== 'line') expect(patterned(fills), `${type}: ${fills}`).toBe(true)
    expect(
      swatches.every((s) => s.includes('gradient')),
      `${type} swatches`,
    ).toBe(true)
    if (type === 'line') expect(new Set(dashes).size, 'one dash per line').toBe(3)
  }
})

test('the default leaves colors alone outside forced colors, and `false` always', async ({
  page,
}) => {
  for (const option of [undefined, false]) {
    const charts = await build(page, option)
    for (const [type, { fills, dashes, swatches }] of Object.entries(charts)) {
      expect(
        fills.some((f) => f.startsWith('url(')),
        `${type}: ${fills}`,
      ).toBe(false)
      expect(
        swatches.every((s) => s === 'none'),
        `${type} swatches`,
      ).toBe(true)
      expect(
        dashes.every((d) => d === 'none'),
        `${type} dashes`,
      ).toBe(true)
    }
  }
})

test('in forced colors the default wears patterns in system colors', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'forced colors are emulated in Chromium')
  await page.emulateMedia({ forcedColors: 'active' })
  const charts = await build(page, undefined)
  for (const [type, { fills, swatches }] of Object.entries(charts)) {
    if (type !== 'line') expect(patterned(fills), `${type}: ${fills}`).toBe(true)
    expect(
      swatches.every((s) => s.includes('gradient')),
      `${type} swatches`,
    ).toBe(true)
  }
  const ink = await page.evaluate(
    () => getComputedStyle(document.querySelector('.tc-pattern-ink') as Element).stroke,
  )
  const canvasText = await page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.color = 'CanvasText'
    document.body.append(probe)
    return getComputedStyle(probe).color
  })
  expect(ink).toBe(canvasText)
  // And `false` still opts out.
  const off = await build(page, false)
  expect(off.bar?.fills.some((f) => f.startsWith('url('))).toBe(false)
})

test('an export keeps the patterns, in the chart and its legend', async ({ page }) => {
  await page.goto('/sandbox.html')
  await page.locator('body[data-ready]').waitFor({ state: 'attached' })
  const svg = await page.evaluate(() => {
    const tc = (window as unknown as { tc: Sandbox }).tc
    const el = document.createElement('div')
    el.style.width = '360px'
    document.body.append(el)
    const series = [0, 1].map((i) => ({ name: `S${i}`, values: [3 + i, 5] }))
    const chart = new tc.Chart(el, {
      type: tc.bar,
      id: 'x',
      patterns: true,
      data: { labels: ['a', 'b'], series },
    })
    for (const animation of document.getAnimations()) animation.finish()
    return tc.exportSVG(chart) as string
  })
  expect(svg.match(/<pattern /g)).toHaveLength(2)
  expect(svg).toMatch(/class="tc-bar"[^>]*fill:url\(&quot;#x-pattern-1&quot;\)/)
  // The legend dots wear the patterns too.
  expect(svg).toMatch(/<circle[^>]*fill:url\(#x-pattern-2\)/)
})

/** How the marks and swatches of a chart are filled, with its first category or mark highlighted. */
async function look(page: Page, type: string, options: object) {
  await page.goto('/sandbox.html')
  await page.locator('body[data-ready]').waitFor({ state: 'attached' })
  return page.evaluate(
    ([name, config]) => {
      const { tc } = window as unknown as {
        tc: { types: Record<string, object>; Chart: new (el: Element, config: object) => Chart }
      }
      interface Chart {
        highlightIndex(index: number): void
        render(): void
      }
      const el = document.createElement('div')
      el.style.width = '360px'
      document.body.append(el)
      const chart = new tc.Chart(el, {
        type: tc.types[name],
        height: 200,
        animate: false,
        ...config,
      })
      const swatches = (where: string) =>
        Array.from(el.querySelectorAll(`.tc-${where}-swatch`), (swatch) => {
          const { backgroundImage, width, clipPath, boxShadow, backgroundColor } =
            getComputedStyle(swatch)
          const worn = backgroundImage !== 'none'
          return { worn, width, clipPath, boxShadow, backgroundColor }
        })
      const legend = swatches('legend')
      const fills = Array.from(
        el.querySelectorAll('svg .tc-series:not(pattern) > *'),
        (mark) => getComputedStyle(mark).fill,
      )
      chart.highlightIndex(0)
      chart.render()
      return { fills, legend, hovered: swatches('legend'), tooltip: swatches('tooltip') }
    },
    [type, options] as const,
  )
}

const parts = [
  { name: 'One', value: 5 },
  { name: 'Two', value: 3 },
]
const series = {
  labels: ['a', 'b'],
  series: [
    { name: 'One', values: [3, 5] },
    { name: 'Two', values: [2, 4] },
  ],
}
const wearing: [string, object][] = [
  ['bar', series],
  ['donut', parts],
  ['gauge', parts],
  ['percentage-bar', parts],
  ['waffle', parts],
  ['treemap', parts],
  ['parliament', parts.map(({ name, value }) => ({ name, seats: value }))],
  ['bullet', parts.map((part) => ({ ...part, target: 6 }))],
  ['scatter', { series: parts.map(({ name, value }) => ({ name, points: [{ x: value, y: 1 }] })) }],
]

for (const [type, data] of wearing) {
  test(`${type}: marks wear the patterns their legend shows`, async ({ page, browserName }) => {
    // Without shapes, which the points of a scatter chart would take instead.
    const options = { data, legend: true, patterns: true, shapes: false }
    const { fills, legend, tooltip } = await look(page, type, options)
    expect(fills.filter((fill) => fill.startsWith('url(')).length).toBeGreaterThan(1)
    expect(legend.map((swatch) => swatch.worn)).toEqual([true, true])
    expect(tooltip[0]?.worn).toBe(true)
    if (browserName !== 'chromium') return
    await page.emulateMedia({ forcedColors: 'active' })
    const forced = await look(page, type, { data, legend: true })
    expect(forced.fills.filter((fill) => fill.startsWith('url(')).length).toBeGreaterThan(1)
    expect(forced.legend.map((swatch) => swatch.worn)).toEqual([true, true])
  })
}

test('a heatmap shows values in its colors: no patterns, in the legend neither', async ({
  page,
  browserName,
}) => {
  const options = { data: series, colorBy: 'series', legend: true, patterns: true }
  const { fills, legend } = await look(page, 'heatmap', options)
  expect(fills.some((fill) => fill.startsWith('url('))).toBe(false)
  expect(legend.map((swatch) => swatch.worn)).toEqual([false, false])
  // Its cells keep their colors in forced colors, and so do the swatches.
  if (browserName !== 'chromium') return
  await page.emulateMedia({ forcedColors: 'active' })
  const forced = await look(page, 'heatmap', { data: series, colorBy: 'series', legend: true })
  expect(forced.legend[0]?.backgroundColor).not.toBe(forced.legend[1]?.backgroundColor)
})

for (const options of [{ patterns: true }, { shapes: true }]) {
  test(`legend swatches stay as they are on hover, ${Object.keys(options)}`, async ({ page }) => {
    const { legend, hovered } = await look(page, 'line', { data: series, ...options })
    expect(hovered).toEqual(legend)
    // Shapes that were asked for show in the legend before a point does.
    expect(legend[1]?.clipPath === 'none').toBe(!('shapes' in options))
  })
}

for (const options of [{ patterns: true }, { shapes: true }]) {
  test(`a hidden entry has a hollow swatch, ${Object.keys(options)}`, async ({
    page,
    browserName,
  }) => {
    const data = { ...series, series: series.series.map((s, i) => ({ ...s, hidden: i === 1 })) }
    for (const forcedColors of ['none', 'active'] as const) {
      if (forcedColors === 'active' && browserName !== 'chromium') continue
      await page.emulateMedia({ forcedColors })
      const { legend } = await look(page, 'line', { data, ...options })
      expect(legend[1]).toMatchObject({ worn: false, clipPath: 'none' })
      expect(legend[1]?.backgroundColor).toBe('rgba(0, 0, 0, 0)')
      expect(legend[1]?.boxShadow).toContain('inset')
    }
  })
}

test('an export in forced colors has the patterns in its legend too', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'forced colors are emulated in Chromium')
  await page.emulateMedia({ forcedColors: 'active' })
  await page.goto('/sandbox.html')
  await page.locator('body[data-ready]').waitFor({ state: 'attached' })
  const svg = await page.evaluate((data) => {
    const { tc } = window as unknown as { tc: Sandbox }
    const el = document.createElement('div')
    el.style.width = '360px'
    document.body.append(el)
    return tc.exportSVG(new tc.Chart(el, { type: tc.bar, id: 'x', animate: false, data })) as string
  }, series)
  expect(svg).toMatch(/<circle[^>]*fill:url\(#x-pattern-2\)/)
})
