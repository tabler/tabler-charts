import { Chart, waffle } from '@tabler/charts'
import '@tabler/charts/style.css'

// A hundred cells, one for each percent, filled row by row from the foot.
new Chart('#chart', {
  type: waffle,
  data: [
    { name: 'Chrome', value: 58 },
    { name: 'Safari', value: 24 },
    { name: 'Firefox', value: 9 },
    { name: 'Edge', value: 6 },
    { name: 'Other', value: 3 },
  ],
  format: (value) => `${value}%`,
  // columns: 20, rows: 5, // another grid of a hundred
  // gap: 3, radius: 2, // space between the cells and their corners
  locale: 'en-US',
})

// One share of a whole: the rest of the total stays empty.
new Chart('#paid', {
  type: waffle,
  data: [{ name: 'Became paid', value: 444 }],
  total: 1200,
  locale: 'en-US',
})

// A cell for every ten trials, in place of a percent.
new Chart('#trials', {
  type: waffle,
  data: [
    { name: 'Paid', value: 284 },
    { name: 'Extended', value: 172 },
    { name: 'Lapsed', value: 524 },
  ],
  unit: 10,
  // rows: 12, // room for 1,200, to share a cell size with a chart beside it
  locale: 'en-US',
})
