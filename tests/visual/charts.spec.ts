import { expect, type Locator, type Page, test } from '@playwright/test'

type Theme = 'light' | 'dark'

/** Demos with time on their axis read the clock: pin it. */
const NOW = new Date('2026-09-30T12:00:00Z')

/** A name for a screenshot file: lowercase words joined by dashes. */
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Open the playground at `hash`, with seeded random data, a fixed clock and a theme. */
async function open(page: Page, hash: string, theme: Theme = 'light'): Promise<void> {
  await page.clock.setFixedTime(NOW)
  await page.addInitScript((mode) => {
    // The demos draw random data: make it the same on every run, and seed it
    // per demo (the page calls __tcSeed before mounting each one), so a change
    // in one demo never shifts the data of the next ones.
    let seed = 42
    Math.random = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }
    const w = window as unknown as { __tcSeed: (id: string) => void }
    w.__tcSeed = (id) => {
      seed = 1
      for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) % 2147483646
      seed += 1
    }
    localStorage.setItem('tc-docs-theme', mode)
  }, theme)
  await page.goto(`/${hash}`)
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(0, 0)
  await settle(page)
}

/** Let resize observers and scheduled renders run (two animation frames). */
async function settle(page: Page): Promise<void> {
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
}

/** Screenshot every element of `locator`, named by `name(index)`, collecting all failures. */
async function shoot(
  locator: Locator,
  name: (index: number) => Promise<string>,
  mask: Locator[] = [],
): Promise<void> {
  const count = await locator.count()
  expect(count).toBeGreaterThan(0)
  for (let i = 0; i < count; i++) {
    const element = locator.nth(i)
    await element.scrollIntoViewIfNeeded()
    await expect.soft(element).toHaveScreenshot(`${await name(i)}.png`, { mask })
  }
}

for (const theme of ['light', 'dark'] as const) {
  test(`gallery, ${theme}`, async ({ page }) => {
    await open(page, '#gallery', theme)
    const items = page.locator('#gallery .gallery-item')
    expect(await items.count()).toBeGreaterThan(30)
    // The chart of each card (not the card, whose height follows its row in the grid).
    const charts = page.locator('#gallery figure.gallery-item > div, #gallery .gallery-item.tiles')
    await shoot(charts, async (i) => {
      const caption = items.nth(i).locator('figcaption strong')
      // Every card has a title, except the row of sparkline tiles.
      const title = (await caption.count()) ? await caption.textContent() : 'sparkline tiles'
      return `gallery-${slug(title ?? '')}-${theme}`
    })
  })
}

test('demos', async ({ page }) => {
  await open(page, '')
  // Demos rendered in iframes (Bootstrap, Tabler) load their own page first.
  for (const id of ['bootstrap', 'tabler']) {
    await page.frameLocator(`#${id} iframe`).locator('svg.tc-chart').first().waitFor()
  }
  await settle(page)
  const demos = page.locator('section.demo:not(#gallery)')
  // The decimation demo shows how long it took to render: different on every run.
  await shoot(demos, async (i) => `demo-${await demos.nth(i).getAttribute('id')}`, [
    page.locator('#decimate output'),
  ])
})

type Box = { x: number; y: number; width: number; height: number }

test.describe('interaction', () => {
  test('line: crosshair, active points and tooltip', async ({ page }) => {
    await open(page, '#line')
    const chart = page.locator('#line .demo-chart')
    const svg = chart.locator('svg.tc-chart')
    const box = (await svg.boundingBox()) as { x: number; y: number; width: number; height: number }
    await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.5)
    await settle(page)
    await expect(chart.locator('.tc-tooltip[data-visible]')).toBeVisible()
    await expect(chart).toHaveScreenshot('interaction-line-hover.png')
  })

  test('bar: hovered band and tooltip', async ({ page }) => {
    await open(page, '#bar')
    const chart = page.locator('#bar .demo-chart')
    await chart.locator('.tc-bar').nth(4).hover()
    await settle(page)
    await expect(chart.locator('.tc-tooltip[data-visible]')).toBeVisible()
    await expect(chart).toHaveScreenshot('interaction-bar-hover.png')
  })

  test('donut: slice halo and tooltip', async ({ page }) => {
    await open(page, '#pie')
    const chart = page.locator('#pie .demo-chart')
    await chart.locator('.tc-slice').first().hover()
    await settle(page)
    await expect(chart.locator('.tc-hover-mark')).toBeVisible()
    await expect(chart).toHaveScreenshot('interaction-donut-hover.png')
  })

  test('zoom: the wheel, a dragged range and the reset button', async ({ page }) => {
    await open(page, '#zoom')
    const demo = page.locator('#zoom')
    const svg = demo.locator('svg.tc-chart')
    const view = demo.locator('output')
    await svg.scrollIntoViewIfNeeded()
    await expect(view).toHaveText('90 – 119')
    const box = (await svg.boundingBox()) as { x: number; y: number; width: number; height: number }
    const at = (share: number) => [box.x + box.width * share, box.y + box.height * 0.5] as const
    // The wheel zooms the chart, and the page stays where it is.
    const scrolled = await page.evaluate(() => window.scrollY)
    await page.mouse.move(...at(0.5))
    await page.mouse.wheel(0, -300)
    await expect(view).not.toHaveText('90 – 119')
    expect(await page.evaluate(() => window.scrollY)).toBe(scrolled)
    await demo.getByRole('button', { name: 'Reset zoom' }).click()
    await expect(view).toHaveText('everything')
    // A drag draws the range, then shows it.
    await page.mouse.move(...at(0.3))
    await page.mouse.down()
    await page.mouse.move(...at(0.6), { steps: 5 })
    await settle(page)
    await expect(demo.locator('.tc-zoom-selection')).toBeVisible()
    await expect(demo.locator('.tc-tooltip[data-visible]')).toHaveCount(0)
    await page.mouse.up()
    await expect(demo.locator('.tc-zoom-selection')).toHaveCount(0)
    await expect(view).not.toHaveText('everything')
    const [start, end] = ((await view.textContent()) ?? '').split(' – ').map(Number)
    expect(start).toBeGreaterThan(20)
    expect(end).toBeLessThan(90)
    expect((end as number) - (start as number)).toBeGreaterThan(20)
    await page.keyboard.press('0')
    await svg.dblclick({ position: { x: box.width / 2, y: box.height / 2 } })
    await expect(view).toHaveText('everything')
  })

  test('brush: a dragged range is the view of the chart above, and back', async ({ page }) => {
    await open(page, '#brush')
    const demo = page.locator('#brush')
    const main = demo.locator('svg.tc-chart').first()
    const brush = demo.locator('svg.tc-chart').last()
    const range = demo.locator('output')
    await brush.scrollIntoViewIfNeeded()
    await expect(range).toHaveText('90 – 119')
    const ticks = () => main.locator('.tc-axis-x text').allTextContents()
    const zoomed = await ticks()
    // Dragging the range moves it, and the chart above follows.
    const mark = (await demo.locator('.tc-brush-selection').boundingBox()) as Box
    const y = mark.y + mark.height / 2
    await page.mouse.move(mark.x + mark.width / 2, y)
    await page.mouse.down()
    await page.mouse.move(mark.x - mark.width, y, { steps: 5 })
    await page.mouse.up()
    await settle(page)
    await expect(range).not.toHaveText('90 – 119')
    const [start, end] = ((await range.textContent()) ?? '').split(' – ').map(Number)
    expect((end as number) - (start as number)).toBe(29)
    expect(end).toBeLessThan(90)
    await expect.poll(ticks).not.toEqual(zoomed)
    // An end of the range resizes it.
    const handle = (await demo.locator('.tc-brush-handle').last().boundingBox()) as Box
    await page.mouse.move(handle.x + handle.width / 2, y)
    await page.mouse.down()
    await page.mouse.move(handle.x + mark.width, y, { steps: 5 })
    await page.mouse.up()
    await expect(range).toHaveText(new RegExp(`^${start} – (?!${end}$)\\d+$`))
    // Zooming the chart above moves the range of the brush.
    await demo.getByRole('button', { name: 'Reset zoom' }).click()
    await expect(range).toHaveText('everything')
  })

  test('keyboard focus and navigation', async ({ page }) => {
    await open(page, '#line')
    const chart = page.locator('#line .demo-chart')
    await chart.locator('svg.tc-chart').focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowDown')
    await settle(page)
    await expect(chart).toHaveScreenshot('interaction-line-keyboard.png')
  })

  test('legend: a hidden series', async ({ page }) => {
    await open(page, '#line')
    const chart = page.locator('#line .demo-chart')
    await chart.locator('.tc-legend-item').first().click()
    await page.mouse.move(0, 0)
    await settle(page)
    await expect(chart).toHaveScreenshot('interaction-line-legend-hidden.png')
  })
})
