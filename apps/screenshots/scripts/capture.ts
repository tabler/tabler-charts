#!/usr/bin/env node
// Builds the screenshot pages, serves the build with Vite's preview server
// and captures every page's #screenshot frame (1024×768: gradient backdrop,
// card and logo) in light and dark, at 1x and @2x: four PNG files per page,
// in captures/. A page with a `gif` becomes two GIF files instead, light and dark.
//
// Only the @2x picture is rasterized by the browser; the 1x file is that
// picture downscaled with a Lanczos filter. Chromium snaps hairlines (grid
// lines, borders) to whole pixels on a 1x surface; a supersampled 1x keeps
// their weight and gives text a smoother edge.
//
// `pnpm screenshots` captures every page, `pnpm screenshots line donut` only
// the named ones.
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from '@playwright/test'
import sharp from 'sharp'
import { build, preview } from 'vite'

type Theme = 'light' | 'dark'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const pagesDir = path.join(root, 'src/pages')
const outDir = path.join(root, 'captures')
const configFile = path.join(root, 'vite.config.ts')

const PORT = Number(process.env.CAPTURE_PORT ?? 4020)

function discoverSlugs(): string[] {
  const all = readdirSync(pagesDir)
    .filter((file) => file.endsWith('.ts'))
    .map((file) => file.replace(/\.ts$/, ''))
    .sort()
  const wanted = process.argv.slice(2).filter((arg) => arg !== '--')
  const unknown = wanted.filter((slug) => !all.includes(slug))
  if (unknown.length > 0) {
    console.error(`No such page: ${unknown.join(', ')}. Pages: ${all.join(', ')}`)
    process.exit(1)
  }
  return wanted.length > 0 ? all.filter((slug) => wanted.includes(slug)) : all
}

function filenameFor(slug: string, theme: Theme, scale: 1 | 2): string {
  return `${slug}${theme === 'dark' ? '-dark' : ''}${scale === 2 ? '@2x' : ''}.png`
}

/** Milliseconds a frame of a GIF stays: 50 frames a second, the fastest browsers play. */
const FRAME = 20

/** Steps the page's time from frame to frame and joins the pictures into a GIF, at 1x. */
async function recordOne(
  page: Page,
  slug: string,
  theme: Theme,
  { from = 0, to, hold = 0 }: { from?: number; to: number; hold?: number },
): Promise<void> {
  const frame = page.locator('#screenshot')
  const box = await frame.boundingBox()
  if (!box) throw new Error(`${slug}: the #screenshot frame is not on the page`)
  const pictures: Buffer[] = []
  // The last frame leads back to the first, so `to` is only drawn when it is held.
  for (let time = from; hold ? time <= to : time < to; time += FRAME) {
    await page.evaluate((ms) => (window as unknown as { seek(ms: number): void }).seek(ms), time)
    const raster = await frame.screenshot()
    pictures.push(
      await sharp(raster)
        .resize(Math.round(box.width), Math.round(box.height), { kernel: 'lanczos3' })
        .removeAlpha()
        .png()
        .toBuffer(),
    )
  }
  const filename = `${slug}${theme === 'dark' ? '-dark' : ''}.gif`
  const delay = pictures.map((_, i) => (hold && i === pictures.length - 1 ? hold : FRAME))
  await sharp(pictures, { join: { animated: true } })
    .gif({ delay, loop: 0 })
    .toFile(path.join(outDir, filename))
  console.log(`  ✓ ${filename}`)
}

/** Captures a page in one theme; returns how many files that made. */
async function captureOne(
  page: Page,
  baseUrl: string,
  slug: string,
  theme: Theme,
): Promise<number> {
  await page.goto(`${baseUrl}/shot.html?page=${slug}&theme=${theme}&record`, { waitUntil: 'load' })
  // Polled on a timer: the animation frames of a page being recorded stand still.
  await page.waitForFunction(
    () => document.documentElement.dataset.screenshotReady === 'true',
    undefined,
    { timeout: 15_000, polling: 50 },
  )
  const error = await page.evaluate(() => document.documentElement.dataset.screenshotError)
  if (error) throw new Error(`${slug}: ${error}`)

  const gif = await page.evaluate(() => document.documentElement.dataset.screenshotGif)
  if (gif) {
    await page.mouse.move(0, 0)
    await recordOne(page, slug, theme, JSON.parse(gif))
    return 1
  }

  // A page that wants its tooltip in the picture says where to hover.
  const hover = await page.evaluate(() => document.documentElement.dataset.screenshotHover)
  if (hover) {
    const [x, y] = hover.split(',').map(Number) as [number, number]
    await page.mouse.move(x - 4, y - 4)
    await page.mouse.move(x, y, { steps: 4 })
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    )
  } else {
    // Nothing hovered: the mouse of the page before must not open a tooltip here.
    await page.mouse.move(0, 0)
  }

  const frame = page.locator('#screenshot')
  const box = await frame.boundingBox()
  if (!box) throw new Error(`${slug}: the #screenshot frame is not on the page`)
  const width = Math.round(box.width)
  const height = Math.round(box.height)

  const raster = await frame.screenshot()
  for (const scale of [2, 1] as const) {
    const filename = filenameFor(slug, theme, scale)
    await sharp(raster)
      .resize(width * scale, height * scale, { kernel: 'lanczos3' })
      .png()
      .toFile(path.join(outDir, filename))
    console.log(`  ✓ ${filename}`)
  }
  return 2
}

async function main(): Promise<void> {
  const slugs = discoverSlugs()
  if (slugs.length === 0) {
    console.error('No pages found to capture.')
    process.exit(1)
  }

  await build({ configFile, logLevel: 'warn' })
  if (!existsSync(path.join(root, 'dist/shot.html'))) throw new Error('The build has no shot.html')
  mkdirSync(outDir, { recursive: true })

  const server = await preview({
    configFile,
    logLevel: 'warn',
    preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
  })
  const baseUrl = `http://127.0.0.1:${PORT}`

  const browser = await chromium.launch()
  try {
    // The frame sits centered in the viewport, on whole pixels.
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
      deviceScaleFactor: 2,
      locale: 'en-US',
      timezoneId: 'UTC',
    })
    let files = 0
    for (const slug of slugs) {
      console.log(slug)
      files += await captureOne(page, baseUrl, slug, 'light')
      files += await captureOne(page, baseUrl, slug, 'dark')
    }
    console.log(
      `\n${files} screenshots written to ${path.relative(path.join(root, '../..'), outDir)}/`,
    )
  } finally {
    await browser.close()
    await server.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
