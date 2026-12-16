import { expect, type Page, test } from '@playwright/test'

/**
 * Legend swatches in the browser (sandbox.html): what the stylesheet draws on
 * the page is what an export draws in SVG, for every kind of swatch.
 */

type Sandbox = Record<string, unknown> & {
  Chart: new (el: Element, config: object) => object
  exportSVG(chart: object): string
}

async function build(page: Page, type: string, options: object, count: number) {
  await page.goto('/sandbox.html')
  await page.locator('body[data-ready]').waitFor({ state: 'attached' })
  return page.evaluate(
    ([type, options, count]) => {
      const tc = (window as unknown as { tc: Sandbox }).tc
      const el = document.createElement('div')
      el.id = 'swatches'
      el.style.width = '600px'
      document.body.append(el)
      const series = Array.from({ length: count }, (_, i) => ({
        name: `S${i}`,
        values: [3 + i, 5, 4],
        ...(i === 1 ? { dash: '4 2' } : {}),
      }))
      const data = { labels: ['a', 'b', 'c'], series }
      const chart = new tc.Chart(el, { type: tc[type], data, locale: 'en-US', ...options })
      for (const animation of document.getAnimations()) animation.finish()
      const markup = tc.exportSVG(chart)
      const svg = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement
      const legend = svg.querySelector(':scope > g:last-of-type') as Element
      const dots = [...el.querySelectorAll('.tc-legend-swatch')]
      return {
        first: el.querySelector('svg')?.classList.contains('tc-chart'),
        names: [...legend.querySelectorAll('text')].map((t) => t.textContent),
        lines: [...legend.querySelectorAll('line')].map((l) => l.getAttribute('style') ?? ''),
        shapes: [...legend.querySelectorAll('circle, path')].map((s) => s.localName),
        fills: [...legend.querySelectorAll('circle, path')].map((s) => s.getAttribute('style')),
        clips: dots.map((s) => getComputedStyle(s).clipPath),
        markup,
      }
    },
    [type, options, count] as const,
  )
}

test('a radar exports its legend, with the lines of its series', async ({ page }) => {
  const { first, names, lines, shapes } = await build(page, 'radar', {}, 2)
  expect(first).toBe(true)
  expect(names).toEqual(['S0', 'S1'])
  expect(shapes).toEqual([])
  expect(lines[0]).not.toContain('dasharray')
  expect(lines[1]).toContain('stroke-dasharray:4 2')
  // The page draws the same line: a solid color, then dashes.
  const drawn = await page
    .locator('#swatches .tc-legend-line')
    .evaluateAll((all) => all.map((el) => getComputedStyle(el, '::before').backgroundImage))
  expect(drawn[0]).toBe('none')
  expect(drawn[1]).toContain('repeating-linear-gradient')
})

test('marker shapes keep their shape in an export', async ({ page }) => {
  const { clips, shapes } = await build(page, 'line', { shapes: true, points: 'all' }, 8)
  expect(clips[0]).toBe('none')
  expect(clips.slice(1).every((clip) => /^(inset|polygon)\(/.test(clip))).toBe(true)
  expect(shapes).toEqual(['circle', ...Array(7).fill('path')])
})

test('next to markers, swatches are solid even with patterns', async ({ page }) => {
  const { fills } = await build(page, 'line', { patterns: true, points: 'all' }, 3)
  expect(fills.some((fill) => fill?.includes('url('))).toBe(false)
})

test('in forced colors the lines take the text color', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'forced colors are emulated in Chromium')
  await page.emulateMedia({ forcedColors: 'active' })
  await build(page, 'radar', {}, 2)
  const { solid, dashed, text } = await page.evaluate(() => {
    const [a, b] = document.querySelectorAll('#swatches .tc-legend-line')
    const probe = document.createElement('div')
    probe.style.color = 'CanvasText'
    document.body.append(probe)
    return {
      solid: getComputedStyle(a as Element, '::before').backgroundColor,
      dashed: getComputedStyle(b as Element, '::before').backgroundImage,
      text: getComputedStyle(probe).color,
    }
  })
  expect(solid).toBe(text)
  expect(dashed.replace(/\bcanvastext\b/gi, text)).toContain(text)
})
