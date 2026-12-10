import { bullet, donut, radar } from '@tabler/charts'
import { chart, el } from '../dom.ts'
import { C, definePage } from '../page.ts'

// Made-up scores of a made-up product, as AI assistants might rate it.
const INDIGO = 'var(--c-indigo)'
const ATTRIBUTES = [
  'Ease of use',
  'Mobile app',
  'Shift swaps',
  'Pricing',
  'Support',
  'Integrations',
]

const SENTIMENT = [
  { name: 'Positive', value: 341, share: '71%', color: C.green },
  { name: 'Neutral', value: 110, share: '23%', color: 'var(--c-violet)' },
  { name: 'Negative', value: 29, share: '6%', color: C.coral },
]

const INSIGHTS = [
  { kind: 'Strongest attribute', name: 'Ease of use', score: 88, average: 62, change: '+9' },
  { kind: 'Weakest attribute', name: 'Integrations', score: 52, average: 60, change: '+4' },
  { kind: 'Biggest gain', name: 'Support', score: 72, average: 53, change: '+11' },
  { kind: 'Biggest lead', name: 'Shift swaps', score: 76, average: 49, change: '+10' },
]

const CSS = `
.positioning { display: grid; grid-template-columns: 3fr 2fr; gap: 12px; }
.positioning .panel { padding-bottom: 8px; }
.positioning .panel-title { margin-bottom: 4px; }
.sentiment { display: grid; grid-template-columns: 1fr; gap: 6px; }
.sentiment-row { display: grid; grid-template-columns: 1fr 44px 88px; align-items: center;
  padding: 3px 0; border-top: 1px solid var(--border); font-size: 12px; font-variant-numeric: tabular-nums; }
.sentiment-row .dot { display: inline-block; width: 8px; height: 8px; margin-right: 8px; border-radius: 50%; }
.insights { margin-top: 10px; }
.insights.table :is(th, td):last-child { width: auto; }
.insights td { padding-top: 4px; padding-bottom: 4px; }
.insights .kind { color: var(--muted); font-size: 11px; }
.insights .score { font-size: 16px; font-weight: 500; }
.insights .score small { margin-left: 3px; color: var(--muted); font-size: 11px; font-weight: 400; }
.insights .bar { display: grid; grid-template-columns: 1fr 28px; gap: 10px; align-items: center; }
.insights .change { display: inline-block; padding: 1px 8px; border-radius: 6px; font-size: 12px; font-weight: 500;
  color: var(--c-green); background: color-mix(in srgb, var(--c-green) 14%, transparent); }
`

export default definePage({
  title: 'Positioning',
  subtitle: 'How AI assistants rate a product against its competitors, last 30 days',
  width: 896,
  render(body) {
    const style = el('style')
    style.textContent = CSS
    body.append(style)

    const top = el('div', 'positioning')
    const attributes = el('div', 'panel')
    attributes.append(el('div', 'panel-title', 'Attributes'))
    chart(
      attributes,
      {
        type: radar,
        title: 'Attributes',
        data: {
          labels: ATTRIBUTES,
          series: [
            { name: 'Aplano', values: [88, 80, 76, 60, 72, 52], color: INDIGO },
            {
              name: 'Competitors’ average',
              values: [62, 58, 49, 55, 53, 60],
              color: C.slate,
              dash: 4,
              fill: false,
              points: false,
            },
          ],
        },
        r: { min: 0, max: 100, show: false, ticks: 4 },
        points: true,
        legend: { position: 'top' },
        aspectRatio: 2.2,
      },
      { '--tc-radar-ring-fill': 'color-mix(in srgb, var(--c-indigo) 3%, transparent)' },
    )

    const sentiment = el('div', 'panel')
    sentiment.append(el('div', 'panel-title', 'Sentiment'))
    chart(sentiment, {
      type: donut,
      title: 'Sentiment',
      data: SENTIMENT.map(({ name, value, color }) => ({ name, value, color })),
      center: { value: '71%', label: 'positive' },
      legend: false,
      innerRadius: 0.78,
      gap: 3,
      cornerRadius: 4,
      height: 128,
    })
    const rows = el('div', 'sentiment')
    for (const item of SENTIMENT) {
      const row = el('div', 'sentiment-row')
      const name = el('span', '', item.name)
      const dot = el('span', 'dot')
      dot.style.background = item.color
      name.prepend(dot)
      row.append(name, el('strong', '', item.share), el('span', 'muted', `${item.value} mentions`))
      rows.append(row)
    }
    sentiment.append(rows)
    top.append(attributes, sentiment)

    const table = el('table', 'table insights')
    const head = el('tr')
    head.append(el('th', '', 'Insight'), el('th', '', 'Score'))
    head.append(el('th', '', 'Aplano against the competitors’ average'), el('th', '', 'Change'))
    table.append(head)
    for (const insight of INSIGHTS) {
      const row = el('tr')
      const name = el('td')
      name.append(el('div', 'kind', insight.kind), el('div', '', insight.name))
      const score = el('td', 'score', String(insight.score))
      score.append(el('small', '', '/ 100'))
      const cell = el('td')
      const bar = el('div', 'bar')
      cell.append(bar)
      chart(
        bar,
        {
          type: bullet,
          title: insight.name,
          data: { name: 'Aplano', value: insight.score, target: insight.average },
          targetName: 'Competitors’ average',
        },
        { '--tc-color-1': INDIGO },
      )
      bar.append(el('span', 'muted', String(insight.average)))
      const change = el('td')
      change.append(el('span', 'change', `↗ ${insight.change}`))
      row.append(name, score, cell, change)
      table.append(row)
    }
    body.append(top, table)
  },
})
