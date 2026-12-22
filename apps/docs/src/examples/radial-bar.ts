import { Chart, radialBar } from '@tabler/charts'
import '@tabler/charts/style.css'

// One bar per entry, from the outside in. All bars share one scale.
new Chart('#chart', {
  type: radialBar,
  data: [
    { name: 'Email', value: 1680 },
    { name: 'Organic search', value: 1240 },
    { name: 'Social', value: 860 },
    { name: 'Referral', value: 410 },
  ],
  // max: 2000, // the end of the scale; a round number above the largest value by default
  // angle: 270, startAngle: 0, // how far around the scale goes, and from where
  // labels: false, // no names beside the bars: the legend names them
  // ticks: false, // no values around the bars
  locale: 'en-US',
})
