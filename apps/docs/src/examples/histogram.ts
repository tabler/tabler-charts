import { Chart, histogram } from '@tabler/charts'
import '@tabler/charts/style.css'

// The values of one measure, in any order: the chart sorts them into bins.
new Chart('#chart', {
  type: histogram,
  data: [118, 124, 131, 135, 139, 142, 144, 148, 151, 153, 157, 162, 168, 175, 183, 196, 214],
  // bins: 8, // about how many bins; their edges fall on round numbers
  // bins: [100, 150, 200, 250], // or the edges themselves
  // name: 'Requests', // the name of the count in the tooltip
  locale: 'en-US',
})

// Bins that are counted elsewhere, for example by the database.
new Chart('#ages', {
  type: histogram,
  data: [
    { from: 0, to: 18, value: 240 },
    { from: 18, to: 65, value: 610 },
    { from: 65, to: 100, value: 150 },
  ],
  locale: 'en-US',
})

// Two groups share the bins and stand back to back; lying down, a population pyramid.
new Chart('#pyramid', {
  type: histogram,
  orientation: 'horizontal',
  data: [
    {
      name: 'Women',
      values: [
        { from: 0, to: 20, value: 310 },
        { from: 20, to: 40, value: 420 },
      ],
    },
    {
      name: 'Men',
      values: [
        { from: 0, to: 20, value: 330 },
        { from: 20, to: 40, value: 410 },
      ],
    },
  ],
  locale: 'en-US',
})

// Without groups the bars take one color:
// #chart { --tc-histogram-color: var(--tc-color-3); }
