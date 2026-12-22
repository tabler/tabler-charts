import { Chart, waterfall } from '@tabler/charts'
import '@tabler/charts/style.css'

// One entry per step, in order: each change starts where the one before ended.
new Chart('#chart', {
  type: waterfall,
  data: [
    { name: 'Revenue', value: 420, total: true }, // a total with a value: where it starts
    { name: 'Costs', value: -180 },
    { name: 'Grants', value: 24 },
    { name: 'Tax', value: -60 },
    { name: 'Profit', total: true }, // a total without one: what it has come to
  ],
  // connectors: false, // no lines between the bars
  // changeName: 'Change', totalName: 'Total', // the names in the tooltip
  locale: 'en-US',
})

// The bars take three colors:
// #chart { --tc-up-color: …; --tc-negative-color: …; --tc-waterfall-total-color: …; }
