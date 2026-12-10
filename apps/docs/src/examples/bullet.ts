import { bullet, Chart } from '@tabler/charts'
import '@tabler/charts/style.css'

// The bar is the value, the line across it the target.
new Chart('#chart', {
  type: bullet,
  data: { name: 'Ease of use', value: 88, target: 62 },
  // data: [{ name: 'A', value: 50, target: 40 }, …], // several bars, one under another
  // max: 100, // the end of the track
  // thickness: 8, gap: 12, // the bars and the space between them
  targetName: 'Competitors’ average',
  locale: 'en-US',
})
