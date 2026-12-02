import { Chart, rangeBar } from '@tabler/charts'
import '@tabler/charts/style.css'

// One entry per range; entries with the same name share a row.
new Chart('#chart', {
  type: rangeBar,
  data: [
    { name: 'Research', from: '2026-01-05', to: '2026-02-10' },
    { name: 'Design', from: '2026-02-01', to: '2026-03-15' },
    { name: 'Development', from: '2026-03-01', to: '2026-05-20' },
    { name: 'Testing', from: '2026-05-01', to: '2026-06-10' },
    { name: 'Launch', from: '2026-06-10', to: '2026-06-24' },
  ],
  // Dates, Date objects or timestamps; leave `type` out for plain numbers.
  x: { type: 'time', utc: true },
  annotations: [{ x: '2026-04-08', label: 'Today' }],
  locale: 'en-US',
})
