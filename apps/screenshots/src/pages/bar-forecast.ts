import { bar } from '@tabler/charts'
import { C, definePage } from '../page.ts'

// Monthly orders with a forecast: the bars after September are lighter.
export default definePage({
  title: 'Orders, with forecast',
  subtitle: 'Orders per month; October–December forecast',
  source: 'Illustrative data',
  config: {
    type: bar,
    data: {
      labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      series: [
        {
          name: 'Orders',
          values: [420, 450, 440, 490, 530, 520, 580, 610, 640, 680, 720, 770],
          color: C.blue,
          dashFrom: 'Sep',
        },
      ],
    },
    legend: false,
    annotations: [{ x: ['Oct', 'Dec'], label: 'Forecast' }],
    aspectRatio: 2,
  },
})
