/**
 * Prints the page of `build.mjs` to `dist/index.pdf`, on one A4 sheet.
 * The charts are styled by CSS, so this takes a browser: Chromium, by Playwright.
 */
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import './build.mjs'

const out = fileURLToPath(new URL('dist/index.pdf', import.meta.url))
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ colorScheme: 'light' })
  await page.goto(new URL('dist/index.html', import.meta.url).href)
  await page.pdf({
    path: out,
    format: 'A4',
    // A4 is 794px wide: at this scale the page gets about 1200px, its desktop layout.
    scale: 0.66,
    printBackground: true,
  })
} finally {
  await browser.close()
}
console.log(out)
