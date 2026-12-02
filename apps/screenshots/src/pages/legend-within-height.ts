import { area, bar } from '@tabler/charts'
import { chart, el } from '../dom.ts'
import { C, definePage, MONTHS } from '../page.ts'

const HEIGHT = 240

// Made-up numbers of a shop: two cards in a row, one chart with a legend and
// one without, both 240 pixels tall.
export default definePage({
  title: 'Two cards, one height',
  subtitle: 'Both charts are 240 px tall: the legend takes its room from the plot',
  width: 840,
  render(body) {
    const row = el('div', 'panels')
    row.style.gridTemplateColumns = '1fr 1fr'
    body.append(row)

    const orders = el('div', 'panel')
    orders.append(el('div', 'panel-title', 'Orders by channel'))
    chart(orders, {
      type: bar,
      title: 'Orders by channel',
      data: {
        labels: MONTHS,
        series: [
          {
            name: 'Online',
            color: C.blue,
            values: [320, 340, 390, 420, 460, 510, 540, 520, 470, 430, 520, 640],
          },
          {
            name: 'In store',
            color: C.teal,
            values: [210, 200, 230, 250, 270, 290, 300, 310, 280, 260, 300, 380],
          },
          {
            name: 'Phone',
            color: C.amber,
            values: [60, 55, 58, 52, 50, 47, 45, 44, 42, 40, 43, 48],
          },
        ],
      },
      stacked: true,
      height: HEIGHT,
      legend: { position: 'bottom', withinHeight: true },
    })

    const revenue = el('div', 'panel')
    row.append(orders, revenue)
    revenue.append(el('div', 'panel-title', 'Revenue'))
    chart(
      revenue,
      {
        type: area,
        title: 'Revenue',
        data: {
          labels: MONTHS,
          series: [
            {
              name: 'Revenue',
              values: [48, 52, 61, 74, 88, 97, 104, 99, 86, 71, 88, 112].map((k) => k * 1000),
            },
          ],
        },
        fill: 'gradient',
        height: HEIGHT,
        y: { format: { style: 'currency', currency: 'USD', notation: 'compact' } },
      },
      { '--tc-color-1': C.violet },
    )
  },
})
