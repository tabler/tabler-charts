import { expect, test } from '@playwright/test'

/**
 * The menu and the legend of a chart in shadow DOM, by mouse and keyboard.
 * Outside the shadow root the document only sees its host, as the target of
 * events and as the element in focus, so this needs a real browser.
 */
for (const tag of ['tabler-chart', 'tabler-chart-shadow']) {
  test(`${tag}: the download menu and the legend`, async ({ page }) => {
    await page.goto('/sandbox.html')
    await page.locator('body[data-ready]').waitFor({ state: 'attached' })
    await page.evaluate((tag) => {
      const el = document.createElement(tag) as HTMLElement & { options: object }
      el.style.cssText = 'display: block; width: 400px; margin: 40px'
      el.setAttribute('type', 'line')
      el.options = {
        data: {
          labels: ['Mon', 'Tue', 'Wed'],
          series: [
            { name: 'North', values: [3, 5, 4] },
            { name: 'South', values: [2, 3, 5] },
          ],
        },
        height: 200,
        animate: false,
        download: ['csv', 'svg'],
        legend: 'bottom',
      }
      document.body.prepend(el)
    }, tag)
    const chart = page.locator(tag).first()
    const item = (name: string) => chart.locator('.tc-download-item', { hasText: name })

    // An entry in focus still counts after the pointer was there. (Before any
    // click, so the browser shows the focus as it does for the keyboard.)
    const entry = chart.locator('.tc-legend-item').first()
    const svg = chart.locator('svg.tc-chart')
    await entry.focus()
    await expect(svg).toHaveAttribute('data-focus')
    await entry.hover()
    await page.mouse.move(5, 5)
    await expect(svg).toHaveAttribute('data-focus')

    await chart.locator('.tc-download-toggle').click()
    await expect(item('CSV')).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(item('SVG')).toBeFocused()
    await page.keyboard.press('ArrowUp')
    const download = page.waitForEvent('download')
    await item('SVG').click()
    expect((await download).suggestedFilename()).toMatch(/\.svg$/)
    await expect(item('SVG')).toBeHidden()

    // A press elsewhere closes the menu.
    await chart.locator('.tc-download-toggle').click()
    await expect(item('SVG')).toBeVisible()
    await page.mouse.click(5, 5)
    await expect(item('SVG')).toBeHidden()
  })
}
