import { bar, Chart, line, scatter } from '@tabler/charts'
import '@tabler/charts/style.css'
// The functions that work the lines out, for a caption or a server.
import { linearRegression } from '@tabler/charts/trend'

const visits = [1180, 1420, 1510, 1390, 1250, 980, 940, 1260, 1530, 1640, 1480, 1390, 1090, 1020]

// A moving average smooths the week out. With a name, the line is read in the
// tooltip under its series, and is a column of the data table.
new Chart('#visits', {
  type: line,
  data: {
    series: [
      {
        name: 'Visits',
        values: visits,
        trend: { type: 'movingAverage', window: 7, name: '7-day average' },
      },
    ],
  },
  locale: 'en-US',
})

// The line of best fit over bars, and how steep it is.
const orders = [310, 284, 352, 371, 340, 398]
new Chart('#orders', {
  type: bar,
  data: {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    series: [{ name: 'Orders', values: orders, trend: 'linear' }],
  },
  locale: 'en-US',
})
const fit = linearRegression(orders.map((value, month) => [month, value]))
console.log(`${Math.round(fit?.slope ?? 0)} more orders each month`)

// Several lines on one series, each with its own look.
new Chart('#latency', {
  type: line,
  data: {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    series: [
      {
        name: 'Response time',
        values: [182, 214, 262, 310, 201],
        trend: ['average', { type: 'median', dash: '1 4', color: '#d63939' }],
      },
    ],
  },
  locale: 'en-US',
})

// In a scatter chart: the line of best fit through the points of a series.
new Chart('#hotels', {
  type: scatter,
  data: {
    series: [
      {
        name: 'Hotels',
        points: [
          { x: 60, y: 3.9 },
          { x: 85, y: 4.1 },
          { x: 120, y: 4.4 },
          { x: 150, y: 4.3 },
          { x: 210, y: 4.8 },
        ],
        trend: 'linear',
      },
    ],
  },
  locale: 'en-US',
})
