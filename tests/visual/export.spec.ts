import { readFile } from 'node:fs/promises'
import { type Download, expect, type Page, test } from '@playwright/test'

/**
 * Export through the playground's export demo: the downloaded SVG must look
 * like the chart on its own (no stylesheet), and images come at 2×.
 */

async function open(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript((mode) => localStorage.setItem('tc-docs-theme', mode), theme)
  await page.goto('/#export')
  await page.locator('#export svg.tc-chart').waitFor()
  await page.evaluate(() => document.fonts.ready)
}

/**
 * The name the file is saved under. WebKit on Linux turns spaces into
 * underscores (libsoup, https://github.com/microsoft/playwright/issues/44130).
 */
function nameOf(file: Download): string {
  const name = file.suggestedFilename()
  return test.info().project.name === 'webkit' ? name.replaceAll('_', ' ') : name
}

async function download(page: Page, format: string): Promise<Buffer> {
  await page.locator('#export select').first().selectOption(format)
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#export button', { hasText: 'Download' }).click(),
  ])
  expect(nameOf(file)).toBe(`Revenue and costs.${format === 'jpeg' ? 'jpg' : format}`)
  return readFile((await file.path()) as string)
}

for (const theme of ['light', 'dark'] as const) {
  test(`the exported svg stands on its own, ${theme}`, async ({ page, browser }) => {
    await open(page, theme)
    const svg = (await download(page, 'svg')).toString()
    expect(svg).toMatch(/^<svg [^>]*xmlns="http:\/\/www.w3.org\/2000\/svg"/)
    expect(svg).not.toContain('tc-hover')
    // Rendered in a blank page: no stylesheet, no custom properties.
    const blank = await browser.newPage({ viewport: { width: 1024, height: 600 } })
    await blank.setContent(`<body style="margin:0">${svg}</body>`)
    await expect(blank.locator('svg')).toHaveScreenshot(`export-svg-${theme}.png`)
    await blank.close()
  })
}

test('images are drawn at twice the chart size', async ({ page }) => {
  await open(page, 'light')
  const box = await page.locator('#export svg.tc-chart').boundingBox()
  const png = await download(page, 'png')
  // PNG header: width and height as big-endian integers at bytes 16 and 20.
  expect(png.subarray(1, 4).toString()).toBe('PNG')
  expect(png.readUInt32BE(16)).toBe(Math.round((box?.width ?? 0) * 2))
  expect(png.readUInt32BE(20)).toBeGreaterThan(Math.round((box?.height ?? 0) * 2))
  const jpeg = await download(page, 'jpeg')
  expect(jpeg[0]).toBe(0xff)
  expect(jpeg[1]).toBe(0xd8)
})

test('the download menu on the chart saves the chosen format', async ({ page }) => {
  await open(page, 'light')
  const toggle = page.locator('#export .tc-download-toggle')
  await toggle.click()
  const menu = page.locator('#export .tc-download-menu')
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitem')).toHaveText(['PNG', 'SVG', 'JPEG', 'WebP', 'CSV'])
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    menu.getByRole('menuitem', { name: 'SVG' }).click(),
  ])
  expect(nameOf(file)).toBe('Revenue and costs.svg')
  await expect(menu).toBeHidden()
  await expect(toggle).toBeFocused()
  // Escape closes it too.
  await toggle.click()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
})

/** Export a chart of the sandbox page, in a container with `css` on it. */
async function exported(page: Page, config: object, css = 'width:360px'): Promise<string> {
  await page.goto('/sandbox.html')
  await page.locator('body[data-ready]').waitFor({ state: 'attached' })
  return page.evaluate(
    ([{ type, ...options }, style]) => {
      const { tc } = window as unknown as { tc: Record<string, unknown> }
      const el = document.createElement('div')
      el.style.cssText = style
      document.body.append(el)
      const Chart = tc.Chart as new (el: Element, config: object) => object
      const chart = new Chart(el, { type: tc[type], animate: false, locale: 'en-US', ...options })
      return (tc.exportSVG as (chart: object) => string)(chart)
    },
    [config as { type: string }, css] as const,
  )
}

const two = (name = 'Two') => ({
  labels: ['a', 'b'],
  series: [
    { name: 'One', values: [1, 4] },
    { name, values: [4, 1] },
  ],
})

test('colors are written as any program reads them', async ({ page }) => {
  const mixed = await exported(page, { type: 'heatmap', data: two() })
  expect(mixed).toMatch(/class="tc-cell"[^>]*fill:rgb\(/)
  expect(mixed).not.toMatch(/oklab|oklch|color\(|color-mix/)
  // Tokens come as they were written: the file takes what they say in the chart's theme.
  const dark = await exported(
    page,
    { type: 'line', data: two() },
    `width:360px;color-scheme:dark;--tc-surface:light-dark(#fff,oklch(0 0 0));--tc-color-1:light-dark(#fff,#010203)`,
  )
  expect(dark).not.toContain('light-dark')
  expect(dark).toMatch(/<rect width="100%" height="100%" fill="rgb\(0, 0, 0\)"/)
  expect(dark).toMatch(/<circle[^>]*fill:rgb\(1, 2, 3\)/)
})

test('a run of a text keeps its own color and weight', async ({ page }) => {
  const svg = await exported(page, {
    type: 'line',
    endLabels: { value: true, change: true },
    data: two(),
  })
  const up = /<tspan[^>]*style="([^"]*)"[^>]*>[^<]*▲/.exec(svg)?.[1]
  const down = /<tspan[^>]*style="([^"]*)"[^>]*>[^<]*▼/.exec(svg)?.[1]
  expect(up).toMatch(/fill:rgb\(.*font-weight:600/)
  expect(down).toMatch(/fill:rgb\(.*font-weight:600/)
  expect(up).not.toBe(down)
})

test('a long name in the legend wraps as on the page', async ({ page }) => {
  const name = 'A very long name of a series that needs more than one line'
  const svg = await exported(page, { type: 'line', data: two(name) }, 'width:240px')
  const rows = [...svg.matchAll(/<tspan[^>]* y="([\d.]+)"[^>]*>([^<]*)<\/tspan>/g)]
  expect(rows.length).toBeGreaterThan(1)
  expect(rows.map((row) => row[2]).join(' ')).toBe(name)
  expect(Number(rows[1]?.[1])).toBeGreaterThan(Number(rows[0]?.[1]) + 10)
})
