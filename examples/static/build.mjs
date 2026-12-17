/**
 * Renders a dashboard into one HTML file: `node build.mjs` writes `dist/index.html`.
 * The charts are SVG in the markup, styled by the stylesheet of the package,
 * so the page ships no JavaScript and loads nothing else.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  area,
  bar,
  calendar,
  chartToString,
  donut,
  gauge,
  legendContent,
  line,
  renderToString,
  resolveLegend,
  resolveSize,
  sparkline,
} from '@tabler/charts'

const locale = 'en-US'
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** The legend as plain text: its entries are toggle buttons, which need JavaScript. */
function legend(config) {
  const { items } = resolveLegend(config)
  const content = legendContent(items, new Set())
  const entries = content.children.map((item) => {
    const { class: className, style } = item.attrs
    return { ...item, tag: 'span', attrs: { class: className, ...(style && { style }) } }
  })
  return `<div class="tc-legend">${renderToString({ ...content, children: entries })}</div>`
}

const svg = (config) => chartToString(config, resolveSize(config))

/**
 * A chart in its container. The `id` has to be unique on the page.
 *
 * Without JavaScript a chart cannot be laid out again for its container: it
 * only scales, and its labels with it. A chart with `narrow` options is
 * therefore drawn twice, and CSS shows the one that suits the screen.
 */
function chart(config, { withLegend = false, narrow } = {}) {
  // At rest from the start: an entrance would run again whenever CSS swaps the drawings.
  const full = { locale, fontSize: 12, animate: false, ...config }
  const drawn = narrow
    ? `<div class="on-wide">${svg(full)}</div><div class="on-narrow">${svg({ ...full, id: `${full.id}-narrow`, ...narrow })}</div>`
    : svg(full)
  return `<div class="tc-container">${withLegend ? legend(full) : ''}${drawn}</div>`
}

const card = (title, subtitle, body, wide = false) => `
      <section class="card${wide ? ' wide' : ''}">
        <h2>${title}</h2>
        <p>${subtitle}</p>
        ${body}
      </section>`

const kpi = (id, name, value, change, data) => `
      <section class="card kpi">
        <h2>${name}</h2>
        <strong>${value}</strong> <span>${change}</span>
        ${chart({ type: sparkline, id, title: `${name}, last 12 months`, data, variant: 'area', width: 240, height: 48 })}
      </section>`

/** Orders per day of the last 26 weeks of 2026: made up, but the same in every build. */
const orders = Array.from({ length: 182 }, (_, i) => {
  const date = Date.UTC(2026, 6, 3 + i)
  const weekend = [0, 6].includes(new Date(date).getUTCDay())
  return { date, value: Math.round((weekend ? 8 : 30) + 14 * Math.sin(i / 9) + ((i * 37) % 17)) }
}).map(({ date, value }) => ({ date, value: Math.max(0, value) }))

const cards = [
  kpi(
    'kpi-revenue',
    'Revenue',
    '$727K',
    '+12.4%',
    [42, 48, 45, 53, 58, 61, 59, 66, 70, 68, 75, 82],
  ),
  kpi(
    'kpi-orders',
    'Orders',
    '9,412',
    '+8.1%',
    [610, 640, 702, 690, 745, 790, 770, 815, 840, 862, 921, 1027],
  ),
  kpi(
    'kpi-clients',
    'New customers',
    '1,286',
    '+3.7%',
    [98, 104, 96, 110, 101, 112, 108, 99, 115, 109, 114, 120],
  ),
  kpi(
    'kpi-returns',
    'Returns',
    '2.9%',
    '−0.6 pp',
    [3.9, 3.7, 3.8, 3.5, 3.6, 3.3, 3.4, 3.2, 3.1, 3.2, 3.0, 2.9],
  ),
  card(
    'Revenue and costs',
    '2026, in thousands of dollars',
    chart(
      {
        type: area,
        id: 'revenue',
        title: 'Revenue and costs in 2026',
        data: {
          labels: months,
          series: [
            { name: 'Revenue', values: [42, 48, 45, 53, 58, 61, 59, 66, 70, 68, 75, 82] },
            { name: 'Costs', values: [30, 31, 33, 34, 36, 35, 38, 40, 41, 43, 44, 47] },
          ],
        },
        y: { zero: true },
        annotations: [{ y: 60, label: 'Target' }],
        width: 720,
        height: 280,
      },
      { withLegend: true, narrow: { width: 340, height: 240 } },
    ),
    true,
  ),
  card(
    'Traffic sources',
    'Share of visits',
    chart(
      {
        type: donut,
        id: 'sources',
        title: 'Traffic sources',
        data: [
          { name: 'Search', value: 46 },
          { name: 'Direct', value: 27 },
          { name: 'Social', value: 16 },
          { name: 'Email', value: 11 },
        ],
        valueLabels: true,
        center: { value: '100%', label: 'of visits' },
        width: 340,
        height: 240,
      },
      { withLegend: true },
    ),
  ),
  card(
    'Sales by channel',
    'Orders per quarter',
    chart(
      {
        type: bar,
        id: 'channels',
        title: 'Sales by channel per quarter',
        data: {
          labels: ['Q1', 'Q2', 'Q3', 'Q4'],
          series: [
            { name: 'Online store', values: [980, 1120, 1245, 1490] },
            { name: 'Marketplace', values: [620, 705, 760, 840] },
            { name: 'Retail', values: [352, 400, 420, 480] },
          ],
        },
        stacked: true,
        maxBarWidth: 56,
        valueLabels: true,
        width: 720,
        height: 280,
      },
      { withLegend: true, narrow: { width: 340, height: 240 } },
    ),
    true,
  ),
  card(
    'Goal progress',
    'Yearly revenue against the plan',
    chart({
      type: gauge,
      id: 'goal',
      title: 'Goal progress: 87%',
      data: 87,
      startAngle: -135,
      angle: 270,
      width: 340,
      height: 260,
    }),
  ),
  card(
    'Server response time',
    'Milliseconds, last 12 hours',
    chart(
      {
        type: line,
        id: 'latency',
        title: 'Server response time',
        data: {
          labels: Array.from({ length: 12 }, (_, i) => `${i + 8}:00`),
          series: [
            { name: 'p50', values: [82, 85, 91, 96, 104, 99, 94, 90, 97, 101, 88, 84] },
            {
              name: 'p95',
              values: [180, 192, 214, 236, 281, 262, 240, 221, 248, 259, 205, 188],
              dash: 4,
            },
          ],
        },
        points: 'last',
        y: { zero: true },
        width: 340,
        height: 220,
      },
      { withLegend: true },
    ),
  ),
  card(
    'Orders per day',
    'Second half of 2026',
    chart(
      {
        type: calendar,
        id: 'orders',
        title: 'Orders per day in the second half of 2026',
        data: orders,
        utc: true,
        width: 720,
      },
      {
        narrow: {
          title: 'Orders per day in the last 13 weeks of 2026',
          weeks: 13,
          width: 340,
        },
      },
    ),
    true,
  ),
]

const css = readFileSync(fileURLToPath(import.meta.resolve('@tabler/charts/style.css')), 'utf8')

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <title>Sales 2026 – Tabler Charts</title>
    <style>
${css}
      body { margin: 0; font-family: system-ui, sans-serif; line-height: 1.4; background: light-dark(#f6f6f4, #111110); color: var(--tc-text-color); }
      main { max-width: 1140px; margin: 0 auto; padding: 32px 16px; }
      h1 { margin: 0 0 4px; font-size: 24px; }
      .lead, .card p { margin: 0 0 16px; color: var(--tc-text-muted); font-size: 14px; }
      .grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 16px; margin-top: 24px; }
      .card { grid-column: span 4; padding: 16px; background: var(--tc-surface); border: 1px solid var(--tc-grid-color); border-radius: 8px; }
      .wide { grid-column: span 8; }
      .kpi { grid-column: span 3; }
      .card h2 { margin: 0; font-size: 15px; font-weight: 600; }
      .kpi h2 { color: var(--tc-text-muted); font-size: 13px; font-weight: 400; }
      .kpi strong { font-size: 22px; }
      .kpi span { color: var(--tc-text-muted); font-size: 13px; }
      .kpi .tc-container { margin-top: 8px; }
      .card .tc-chart { margin: 0 auto; }
      .tc-legend .tc-legend-item { cursor: default; background: none; }
      .on-narrow { display: none; }
      @media (max-width: 600px) {
        .on-wide { display: none; }
        .on-narrow { display: block; }
      }
      @media (max-width: 860px) {
        .card, .wide { grid-column: span 12; }
        .kpi { grid-column: span 6; }
      }
    </style>
  </head>
  <body>
    <main>
      <h1>Sales 2026</h1>
      <p class="lead">Sample data. Rendered on the server, with no JavaScript in the page.</p>
      <div class="grid">${cards.join('')}
      </div>
    </main>
  </body>
</html>
`

const out = new URL('dist/index.html', import.meta.url)
mkdirSync(new URL('.', out), { recursive: true })
writeFileSync(out, html)
console.log(`${fileURLToPath(out)} (${Math.round(Buffer.byteLength(html) / 1024)} kB)`)
