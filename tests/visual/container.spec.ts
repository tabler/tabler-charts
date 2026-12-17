import { expect, test } from '@playwright/test'

/** The library as the sandbox page puts it on `window.tc`: what these tests call. */
interface Sandbox {
  line: object
  Chart: new (el: Element, config: object) => { destroy(): void }
  renderContainer(config: object): { html: string; attributes: Record<string, string> }
}

/**
 * A chart's element belongs to the page, which may set its class at any time.
 * What the library lays beside and over the chart keeps its place, so this
 * measures the layout in a real browser.
 */
test('a legend beside the chart and the tooltip stay when the page sets the class', async ({
  page,
}) => {
  await page.goto('/sandbox.html')
  await page.locator('body[data-ready]').waitFor({ state: 'attached' })
  await page.evaluate(() => {
    const el = document.createElement('tabler-chart') as HTMLElement & { options: object }
    el.id = 'mine'
    el.style.cssText = 'width: 500px; margin: 120px 40px'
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
      legend: { position: 'right' },
    }
    document.body.prepend(el)
  })
  const svg = page.locator('#mine svg.tc-chart')
  const box = async (selector: string) => {
    const found = await page.locator(`#mine ${selector}`).boundingBox()
    if (!found) throw new Error(`no ${selector}`)
    return found
  }
  const check = async () => {
    const chart = await box('svg.tc-chart')
    const legend = await box('.tc-legend')
    expect(legend.x).toBeGreaterThanOrEqual(chart.x + chart.width)
    expect(legend.y).toBeLessThan(chart.y + chart.height)
    await page.mouse.move(5, 5)
    await svg.hover()
    await expect(page.locator('#mine .tc-tooltip')).toHaveAttribute('data-visible')
    // (It may still glide to its place.)
    await expect
      .poll(async () => Math.abs((await box('.tc-tooltip')).y - chart.y))
      .toBeLessThan(chart.height)
  }
  await check()
  // The element that holds the chart, whatever it is.
  await svg.evaluate((node) => {
    ;(node.parentElement as HTMLElement).className = 'card active'
  })
  await check()
})

test('a legend that moves below a narrow chart keeps the keyboard focus', async ({ page }) => {
  await page.goto('/sandbox.html')
  await page.locator('body[data-ready]').waitFor({ state: 'attached' })
  await page.evaluate(() => {
    const el = document.createElement('tabler-chart') as HTMLElement & { options: object }
    el.id = 'narrow'
    el.style.cssText = 'width: 240px; margin: 40px'
    el.setAttribute('type', 'line')
    el.options = {
      data: {
        labels: ['Mon', 'Tue', 'Wed'],
        series: [
          { name: 'Northern region', values: [3, 5, 4] },
          { name: 'Southern region', values: [2, 3, 5] },
        ],
      },
      height: 200,
      animate: false,
      legend: { position: 'auto-left' },
    }
    document.body.prepend(el)
  })
  await expect(page.locator('#narrow .tc-legend')).toHaveAttribute('data-position', 'bottom')
  const entry = page.locator('#narrow .tc-legend-item').first()
  await entry.focus()
  // Each press draws the chart again.
  for (const pressed of ['false', 'true']) {
    await page.keyboard.press('Enter')
    await expect(entry).toHaveAttribute('aria-pressed', pressed)
    await expect(entry).toBeFocused()
  }
})

for (const position of ['right', 'left', 'auto']) {
  test(`a chart has its width next to a long legend from the first render, ${position}`, async ({
    page,
  }) => {
    await page.goto('/sandbox.html')
    await page.locator('body[data-ready]').waitFor({ state: 'attached' })
    const widths = await page.evaluate((side) => {
      const { tc } = window as unknown as {
        tc: { line: object; Chart: new (el: Element, config: object) => { render(): void } }
      }
      const name = 'A very long name of a series that wraps onto several lines in a legend'
      return [400, 900].map((width) => {
        const el = document.createElement('div')
        el.style.width = `${width}px`
        document.body.append(el)
        const chart = new tc.Chart(el, {
          type: tc.line,
          height: 200,
          animate: false,
          legend: { position: side },
          data: {
            labels: ['a', 'b'],
            series: [
              { name: 'One', values: [1, 2] },
              { name, values: [2, 1] },
            ],
          },
        })
        const svg = () => el.querySelector('svg.tc-chart') as SVGSVGElement
        const first = [svg().getAttribute('width'), svg().getBoundingClientRect().width]
        chart.render()
        return [...first, svg().getAttribute('width')]
      })
    }, position)
    for (const [first, drawn, second] of widths) {
      expect(first).toBe(second)
      expect(Math.round(Number(drawn))).toBe(Number(first))
    }
  })
}

test('a token of the page reaches every chart type', async ({ page }) => {
  await page.goto('/sandbox.html')
  await page.locator('body[data-ready]').waitFor({ state: 'attached' })
  const read = (tag: string, css: string) =>
    page.evaluate(
      ([name, style]) => {
        const draw = (type: string, data: object, mark: string) => {
          const el = document.createElement(name) as HTMLElement & { options: object }
          el.style.cssText = `display:block;width:300px;${style}`
          el.setAttribute('type', type)
          el.options = { data, height: 100, animate: false }
          document.body.append(el)
          const found = (el.shadowRoot ?? el).querySelector(mark)
          if (!found) throw new Error(`no ${mark}`)
          return getComputedStyle(found)
        }
        const links = [{ from: 'a', to: 'b', value: 2 }]
        return [
          draw('sparkline', [1, 2, 3], '.tc-line').strokeWidth,
          draw('sankey', { links }, '.tc-sankey-link').fillOpacity,
        ]
      },
      [tag, css] as const,
    )
  for (const tag of ['tabler-chart', 'tabler-chart-shadow']) {
    expect(await read(tag, '')).toEqual(['1.5px', '0.35'])
    expect(await read(tag, '--tc-stroke-width:4px;--tc-area-opacity:0.8')).toEqual(['4px', '0.8'])
  }
  // Further out, with a theme in between.
  await page.evaluate(() => {
    document.body.dataset.theme = 'light'
    document.documentElement.style.cssText = '--tc-stroke-width:3px;--tc-area-opacity:0.6'
  })
  for (const tag of ['tabler-chart', 'tabler-chart-shadow']) {
    expect(await read(tag, '')).toEqual(['3px', '0.6'])
  }
})

test('markup from renderContainer() takes the room the chart has in the browser', async ({
  page,
}) => {
  await page.goto('/sandbox.html')
  await page.locator('body[data-ready]').waitFor({ state: 'attached' })
  const sizes = await page.evaluate(() => {
    const { tc } = window as unknown as { tc: Sandbox }
    const data = {
      labels: ['a', 'b', 'c'],
      series: [
        { name: 'North', values: [3, 5, 4] },
        { name: 'South', values: [2, 3, 5] },
      ],
    }
    const out: [string, string, string][] = []
    const cases = [320, 900].flatMap((width) => [
      { width, height: 0 },
      { width, height: 240 },
    ])
    for (const { width, height } of cases) {
      for (const position of ['top', 'bottom', 'left', 'right'] as const) {
        const config = {
          type: tc.line,
          id: 'ssr',
          data,
          animate: false,
          legend: { position },
          ...(height && { height }),
        }
        const el = document.createElement('div')
        el.style.width = `${width}px`
        const { html, attributes } = tc.renderContainer(config)
        el.innerHTML = html
        for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value)
        document.body.append(el)
        const boxes = () =>
          ['svg.tc-chart', '.tc-legend']
            .map((part) => {
              const { x, y, width, height } = (
                el.querySelector(part) as Element
              ).getBoundingClientRect()
              return [x, y, width, height].map(Math.round).join()
            })
            .join(' ')
        const before = boxes()
        const chart = new tc.Chart(el, config)
        out.push([`${position} ${width} ${height}`, before, boxes()])
        chart.destroy()
        el.remove()
      }
    }
    return out
  })
  expect(sizes).toHaveLength(16)
  for (const [name, server, browser] of sizes) expect(server, name).toBe(browser)
})
