import { boxplot, Chart } from '@tabler/charts'
import '@tabler/charts/style.css'

new Chart('#chart', {
  type: boxplot,
  data: [
    // The values of a group: the chart works out the box, the whiskers and the outliers.
    { name: 'Mon', values: [120, 135, 150, 152, 160, 171, 180, 196, 410] },
    // Or the five numbers, when they are already known.
    { name: 'Tue', min: 110, q1: 140, median: 158, q3: 182, max: 230, outliers: [320] },
  ],
  // whiskers: 'minmax', // to the lowest and the highest value, no outliers
  // names: { median: 'Median', q1: 'Q1', q3: 'Q3', min: 'Min', max: 'Max' },
  locale: 'en-US',
})

// The boxes take one color:
// #chart { --tc-boxplot-color: var(--tc-color-3); }
