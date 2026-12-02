import { bar } from '@tabler/charts'
// The download menu saves through the export entry.
import '@tabler/charts/export'
import { chart } from '../dom.ts'
import { C, definePage, MONTHS } from '../page.ts'

export default definePage({
  title: 'Monthly revenue',
  subtitle: 'The download menu: the picture as PNG or SVG, the data as CSV',
  width: 720,
  render(body) {
    const host = chart(
      body,
      {
        type: bar,
        title: 'Monthly revenue',
        data: {
          labels: MONTHS,
          series: [
            {
              name: 'Revenue',
              values: [48, 52, 61, 74, 88, 97, 104, 99, 86, 71, 58, 50].map((k) => k * 1000),
            },
          ],
        },
        radius: 4,
        legend: false,
        download: ['png', 'svg', 'csv'],
        y: { format: { style: 'currency', currency: 'USD', notation: 'compact' } },
        aspectRatio: 2.2,
      },
      { '--tc-color-1': C.blue },
    )
    // The menu as a click on its button leaves it, without the keyboard focus ring.
    const menu = host.querySelector<HTMLElement>('.tc-download-menu')
    if (menu) menu.hidden = false
    host.querySelector('.tc-download-toggle')?.setAttribute('aria-expanded', 'true')
  },
  // On the CSV entry of the menu.
  hover: { x: 0.955, y: 0.26 },
})
