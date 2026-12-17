// @vitest-environment happy-dom
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { TableContext } from './chart.ts'
import { Chart } from './chart-default.ts'
import { types } from './chart-types.ts'
import { line } from './charts/line.ts'
import { pie } from './charts/pie.ts'
import { downloadChart, exportCSV, exportSVG } from './export.ts'
import { flush } from './scheduler.ts'
import './log.ts'
import './time.ts'

const data = {
  labels: ['Mon', 'Tue', 'Wed'],
  series: [
    { name: 'Visitors', values: [3, 5, 4] },
    { name: 'Sign-ups', values: [1, 2, 1] },
  ],
}

function mount(css = '') {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const el = document.createElement('div')
  document.body.append(el)
  const chart = new Chart(el, {
    type: line,
    data,
    width: 400,
    height: 200,
    locale: 'en-US',
    title: 'Weekly visitors',
  })
  return { el, chart }
}

const parse = (markup: string) =>
  new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('exportSVG()', () => {
  test('a standalone svg document with a title, from a chart or its element', () => {
    const { el, chart } = mount()
    const svg = parse(exportSVG(chart))
    expect(svg.getAttribute('xmlns')).toBe('http://www.w3.org/2000/svg')
    expect(svg.getAttribute('class')).toBeNull()
    expect(svg.querySelector('title')?.textContent).toBe('Weekly visitors')
    expect(svg.querySelectorAll('.tc-line')).toHaveLength(2)
    expect(exportSVG(el)).toBe(exportSVG(chart))
    expect(exportSVG(el.querySelector('svg') as Element)).toBe(exportSVG(chart))
  })

  test('inlines the computed styles of the marks', () => {
    const { chart } = mount('.tc-series-1 .tc-line { stroke: rgb(255, 0, 0); stroke-width: 3px }')
    const first = parse(exportSVG(chart)).querySelector('.tc-series-1 .tc-line')
    expect(first?.getAttribute('style')).toContain('stroke:rgb(255, 0, 0)')
    expect(first?.getAttribute('style')).toContain('stroke-width:3px')
  })

  test('turns CSS transforms into transform attributes', () => {
    const { chart } = mount()
    const svg = parse(exportSVG(chart))
    const tick = svg.querySelector('.tc-tick')
    expect(tick?.getAttribute('style') ?? '').not.toContain('translate')
    expect(tick?.getAttribute('transform')).toMatch(/^(matrix\(1, 0, 0, 1|translate\()[\d., ]+\)$/)
  })

  test('leaves the hover marks and hidden elements out', () => {
    const { chart } = mount('.tc-grid { display: none }')
    chart.highlightIndex(1)
    flush()
    expect(document.querySelector('.tc-hover-layer')).not.toBeNull()
    const svg = parse(exportSVG(chart))
    expect(svg.querySelector('.tc-hover-layer')).toBeNull()
    expect(svg.querySelector('.tc-grid')).toBeNull()
  })

  test('paints the surface color behind the chart, another color, or none', () => {
    const { chart } = mount('.tc-chart { --tc-surface: #123456 }')
    const background = (markup: string) => parse(markup).querySelector(':scope > rect')
    expect(background(exportSVG(chart))?.getAttribute('fill')).toBe('#123456')
    expect(background(exportSVG(chart, { background: 'white' }))?.getAttribute('fill')).toBe(
      'white',
    )
    expect(background(exportSVG(chart, { background: false }))).toBeNull()
  })

  test('draws the legend into the image, unless asked not to', () => {
    const { chart } = mount()
    chart.toggleSeries('Sign-ups', true)
    flush()
    const svg = parse(exportSVG(chart))
    const names = Array.from(svg.querySelectorAll(':scope > g > text')).map((t) => t.textContent)
    expect(names).toEqual(['Visitors', 'Sign-ups'])
    // The hidden entry keeps a hollow swatch.
    const swatches = Array.from(svg.querySelectorAll(':scope > g > circle'))
    expect(swatches[1]?.getAttribute('style')).toContain('fill:none')
    expect(parse(exportSVG(chart, { legend: false })).querySelector(':scope > g > text')).toBeNull()
  })

  test('draws a legend beside the chart where the page shows it', () => {
    const { el, chart } = mount()
    chart.update({ legend: { position: 'right' } } as never)
    flush()
    const legend = el.querySelector('.tc-legend') as HTMLElement
    const rect = (x: number, y: number, width: number, height: number) =>
      ({ left: x, top: y, right: x + width, bottom: y + height, width, height }) as DOMRect
    // The chart at the left, the legend 16px to its right, centered on it.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (this === legend) return rect(416, 80, 90, 40)
      if (legend.contains(this)) return rect(420, 90, 8, 8)
      return rect(0, 0, 400, 200)
    })
    const svg = parse(exportSVG(chart))
    expect(svg.getAttribute('viewBox')).toBe('0 0 506 200')
    const [wrap, entries] = Array.from(svg.querySelectorAll(':scope > g'))
    expect(wrap?.getAttribute('transform')).toBeNull()
    expect(entries?.getAttribute('transform')).toBe('translate(416 80)')
  })

  test('explains a missing chart', () => {
    expect(() => exportSVG(document.createElement('div'))).toThrow(/no rendered chart/)
  })
})

describe('exportCSV()', () => {
  const csv = (config: object, options?: { delimiter?: string }) => {
    const el = document.createElement('div')
    document.body.append(el)
    const chart = new Chart(el, { width: 400, height: 200, locale: 'en-US', ...config } as never)
    return { chart, text: () => exportCSV(chart, options) }
  }

  test('a row per category and a column per series, with plain values', () => {
    const { text } = csv({
      type: line,
      data: {
        labels: ['Mon', 'Tue', 'Wed'],
        series: [
          { name: 'Price', values: [1234.5, null, -2] },
          { name: 'Sold', values: [3, 5, 4] },
        ],
      },
      // The file has the numbers, not their display text.
      y: { format: { style: 'currency', currency: 'USD' } },
    })
    expect(text()).toBe(',Price,Sold\r\nMon,1234.5,3\r\nTue,,5\r\nWed,-2,4')
  })

  test('leaves hidden series out, and has every row whatever the table shows', () => {
    const { chart, text } = csv({ type: line, data, table: { maxRows: 1 } })
    expect(text().split('\r\n')).toHaveLength(4)
    chart.toggleSeries('Sign-ups')
    flush()
    expect(text()).toBe(',Visitors\r\nMon,3\r\nTue,5\r\nWed,4')
  })

  test('dates in ISO 8601 on a time axis, on the clock of the chart', () => {
    const dates = (labels: unknown[], utc = false) =>
      csv({
        type: line,
        x: { type: 'time', utc },
        data: { labels, series: [{ name: 'A', values: labels.map((_, i) => i) }] },
      })
        .text()
        .split('\r\n')
        .slice(1)
        .map((row) => row.split(',')[0])
    // Days alone, or all of them with the time.
    expect(dates([new Date(2026, 0, 1), new Date(2026, 0, 2)])).toEqual([
      '2026-01-01',
      '2026-01-02',
    ])
    const noon = new Date(2026, 0, 1, 12, 30)
    expect(dates([new Date(2026, 0, 1), noon])).toEqual(['2026-01-01T00:00', '2026-01-01T12:30'])
    expect(dates([new Date(2026, 0, 1, 0, 0, 5)])).toEqual(['2026-01-01T00:00:05'])
    const day = Date.UTC(2026, 0, 1)
    expect(dates([day], true)).toEqual(['2026-01-01'])
    expect(dates([day, day + 1], true)).toEqual([
      '2026-01-01T00:00:00.000Z',
      '2026-01-01T00:00:00.001Z',
    ])
    // Text stays as it was given.
    expect(dates(['2026-01-01', '2026-01-02T10:00Z'])).toEqual(['2026-01-01', '2026-01-02T10:00Z'])
  })

  test('quotes what needs it, and takes another delimiter', () => {
    const tricky = {
      labels: ['a,b', 'say "hi"', 'two\nlines'],
      series: [{ name: 'A;B', values: [1.5, 2, 3] }],
    }
    expect(csv({ type: line, data: tricky }).text()).toBe(
      ',A;B\r\n"a,b",1.5\r\n"say ""hi""",2\r\n"two\nlines",3',
    )
    expect(csv({ type: line, data: tricky }, { delimiter: ';' }).text()).toBe(
      ';"A;B"\r\na,b;1.5\r\n"say ""hi""";2\r\n"two\nlines";3',
    )
  })

  test('text is never a formula, numbers keep their sign', () => {
    const { text } = csv({
      type: line,
      data: {
        labels: ['=SUM(A1:A9)', '@cmd', '-5'],
        series: [{ name: '+1+1', values: [-1, 2, 3] }],
      },
    })
    expect(text()).toBe(",'+1+1\r\n'=SUM(A1:A9),-1\r\n'@cmd,2\r\n-5,3")
  })

  test('shares stay text', () => {
    const { text } = csv({
      type: pie,
      data: [
        { name: 'Direct', value: 75 },
        { name: 'Search', value: 25 },
      ],
    })
    expect(text()).toBe(',Value,Share\r\nDirect,75,75%\r\nSearch,25,25%')
  })

  test('the prices of a candle, also of one that is not drawn', () => {
    const { text } = csv({
      type: types.candlestick,
      data: [
        { x: new Date(2026, 0, 1), open: 24_810, high: 24_821.5, low: 24_803, close: 24_814 },
        { x: new Date(2026, 0, 2), open: 1, high: 2, low: null, close: 2 },
      ],
      x: { type: 'time' },
      y: { format: { notation: 'compact' } },
    })
    expect(text()).toBe(
      ',Open,High,Low,Close\r\n2026-01-01,24810,24821.5,24803,24814\r\n2026-01-02,1,2,,2',
    )
  })

  test('the ends of a range as dates, all as exact as one needs', () => {
    const data = [
      { name: 'A', from: new Date(2026, 0, 1), to: new Date(2026, 0, 3) },
      { name: 'B', from: new Date(2026, 0, 2), to: new Date(2026, 0, 4) },
    ]
    const ranges = (more: object[] = []) =>
      csv({ type: types['range-bar'], x: { type: 'time' }, data: [...data, ...more] }).text()
    expect(ranges()).toBe(',From,To\r\nA,2026-01-01,2026-01-03\r\nB,2026-01-02,2026-01-04')
    const noon = { name: 'C', from: new Date(2026, 0, 2), to: new Date(2026, 0, 2, 12) }
    expect(ranges([noon])).toContain('A,2026-01-01T00:00,2026-01-03T00:00')
  })

  test('the days of a calendar that have an entry', () => {
    const { text } = csv({
      type: types.calendar,
      data: [
        { date: '2026-01-05', value: 1234.5 },
        { date: '2026-01-07', value: 2 },
      ],
    })
    expect(text()).toBe(',\r\n2026-01-05,1234.5\r\n2026-01-07,2')
  })

  test('a zero that a log axis cannot show', () => {
    const { text } = csv({
      type: line,
      data: { labels: ['x', 'y'], series: [{ name: 'A', values: [0, 10] }] },
      y: { scale: 'log' },
    })
    expect(text()).toBe(',A\r\nx,0\r\ny,10')
  })

  test('new data right away, before it is drawn', () => {
    const { chart, text } = csv({ type: line, data })
    const next = { labels: ['Mon'], series: [{ name: 'Visitors', values: [7] }] }
    chart.setData(next as never)
    expect(text()).toBe(',Visitors\r\nMon,7')
    chart.toggleSeries('Visitors')
    expect(text()).toBe('\r\nMon')
  })

  describe('a chart type of the page', () => {
    const own = (more: object) => ({ name: 'own', render: () => null, ...more })

    test('gives the text of its table', () => {
      const table = () => ({ columns: ['', 'V'], rows: [['a', '1 zł']] })
      expect(csv({ type: own({ table }), data: [1] }).text()).toBe(',V\r\na,1 zł')
    })

    test('or plain values, when it reads `context.plain`', () => {
      const table = (_: object, { plain }: TableContext) => ({
        columns: ['', 'V'],
        rows: [['a', plain ? '1' : '1 zł']],
      })
      expect(csv({ type: own({ table }), data: [1] }).text()).toBe(',V\r\na,1')
    })

    test('needs no table for labels and series', () => {
      expect(csv({ type: own({}), data }).text()).toContain('Mon,3')
      expect(() => csv({ type: own({}), data: [1] }).text()).toThrow(/no data for a CSV/)
    })
  })

  test('needs the chart, not its element', () => {
    const { el } = mount()
    expect(() => exportCSV(el as never)).toThrow(/takes the chart/)
  })
})

describe('downloadChart()', () => {
  test('saves the data as a csv file that spreadsheets read as UTF-8', async () => {
    const { chart } = mount()
    const created = vi.fn((_blob: Blob) => 'blob:chart')
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: created, revokeObjectURL: vi.fn() }))
    let saved: HTMLAnchorElement | undefined
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved = this
    })
    await downloadChart(chart, { format: 'csv' })
    expect(saved?.download).toBe('Weekly visitors.csv')
    const blob = created.mock.calls[0]?.[0] as Blob
    expect(blob.type).toBe('text/csv;charset=utf-8')
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    expect(new TextDecoder().decode(bytes)).toBe(exportCSV(chart))
  })

  test('saves an svg file named after the title', async () => {
    const { chart } = mount()
    const created = vi.fn((_blob: Blob) => 'blob:chart')
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: created, revokeObjectURL: vi.fn() }))
    let saved: HTMLAnchorElement | undefined
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved = this
    })
    await downloadChart(chart, { format: 'svg' })
    expect(saved?.download).toBe('Weekly visitors.svg')
    expect(created.mock.calls[0]?.[0].type).toBe('image/svg+xml')
    await downloadChart(chart, { format: 'svg', filename: 'sales/q1' })
    expect(saved?.download).toBe('salesq1.svg')
  })

  test('a chart without a title is saved as "chart"', async () => {
    const { el, chart } = mount()
    chart.update({ title: undefined } as never)
    flush()
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: () => 'blob:chart', revokeObjectURL: vi.fn() }),
    )
    const names: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download)
    })
    const svg = el.querySelector('svg.tc-chart') as SVGSVGElement
    for (const target of [chart, el, svg]) await downloadChart(target, { format: 'svg' })
    expect(names).toEqual(['chart.svg', 'chart.svg', 'chart.svg'])
  })
})
