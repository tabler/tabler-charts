import { type CDPSession, expect, type Page, test } from '@playwright/test'

/**
 * Fingers on the charts that take drags: a zoomed chart, a brush and a map.
 * The browser decides which touches reach the page (`touch-action`), so this
 * needs real ones, which only Chromium can be given.
 */
test.use({ hasTouch: true, viewport: { width: 640, height: 800 } })

type Point = [number, number]
type ChartElement = HTMLElement & {
  options: object
  chart: {
    config: Record<string, unknown>
    interaction: { hitIndex(i: number): { x: number } }
  }
}

const data = { series: [{ name: 'A', values: Array.from({ length: 20 }, (_, i) => i % 5) }] }

async function open(page: Page, type: string, options: object): Promise<CDPSession> {
  await page.goto('/sandbox.html')
  await page.locator('body[data-ready]').waitFor({ state: 'attached' })
  await page.evaluate(
    ({ type, options }) => {
      const el = document.createElement('tabler-chart') as HTMLElement & { options: object }
      el.id = 'touched'
      el.style.cssText = 'display: block; width: 600px; margin: 20px'
      el.setAttribute('type', type)
      el.options = { height: 300, animate: false, legend: false, ...options }
      document.body.prepend(el)
    },
    { type, options },
  )
  await page.locator('#touched svg.tc-chart').waitFor()
  return page.context().newCDPSession(page)
}

/** Fingers go down one after the other, move together in small steps, and go up. */
async function swipe(cdp: CDPSession, from: Point[], by: Point): Promise<void> {
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
  for (let i = 1; i <= from.length; i++) await send('touchStart', from.slice(0, i))
  const steps = 8
  for (let i = 1; i <= steps; i++)
    await send(
      'touchMove',
      from.map(([x, y]) => [x + (by[0] * i) / steps, y + (by[1] * i) / steps]),
    )
  await send('touchEnd', [])
}

const option = (page: Page, name: string) =>
  page.evaluate(
    (name) => (document.querySelector('#touched') as ChartElement).chart.config[name],
    name,
  )
/** A category of the chart on the screen, in the middle of its height. */
const spot = (page: Page, index: number): Promise<Point> =>
  page.evaluate((index) => {
    const el = document.querySelector('#touched') as ChartElement
    const box = (el.querySelector('svg.tc-chart') as Element).getBoundingClientRect()
    return [box.left + el.chart.interaction.hitIndex(index).x, box.top + box.height / 2]
  }, index)

test('two fingers move the range of a zoomed chart', async ({ page }) => {
  const cdp = await open(page, 'line', { data, zoom: true, view: { start: 5, end: 10 } })
  const [a, b] = [await spot(page, 2), await spot(page, 3)]
  const step = b[0] - a[0]
  await swipe(cdp, [a, b], [-2 * step, 0])
  await expect.poll(() => option(page, 'view')).toEqual({ start: 7, end: 12 })
})

test('two fingers move a magnified map', async ({ page }) => {
  const map = {
    width: 100,
    height: 50,
    regions: { A: { name: 'Aland', path: 'M10 10l20 0 0 20-20 0z' } },
  }
  const view = { x: 20, y: 10, scale: 4 }
  const cdp = await open(page, 'map', { map, data: { A: 1 }, scale: false, zoom: true, view })
  // 600 pixels for 100 units, magnified 4 times: 24 pixels per unit.
  const box = await page.locator('#touched svg.tc-chart').boundingBox()
  const at = (dx: number): Point => [300 + dx, (box?.y ?? 0) + 150]
  await swipe(cdp, [at(-60), at(60)], [-120, 48])
  await expect
    .poll(async () => {
      const now = (await option(page, 'view')) as typeof view
      return [Math.round(now.x), Math.round(now.y), now.scale]
    })
    .toEqual([25, 8, 4])
})

for (const off of [-16, 0, 16])
  test(`a finger ${off} px from an end of the brush resizes it`, async ({ page }) => {
    const cdp = await open(page, 'line', { data, brush: true, selection: { start: 5, end: 12 } })
    const box = await page.locator('#touched .tc-brush-handle').nth(1).boundingBox()
    const [[first], [second, y]] = [await spot(page, 0), await spot(page, 1)]
    const from: Point = [(box?.x ?? 0) + 3 + off, y]
    await swipe(cdp, [from], [3 * (second - first), 0])
    await expect
      .poll(async () => ((await option(page, 'selection')) as { start: number }).start)
      .toBe(5)
    const { end } = (await option(page, 'selection')) as { end: number }
    expect(Math.abs(end - 15)).toBeLessThanOrEqual(1)
  })
