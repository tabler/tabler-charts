import page from './donut-legend-side.ts'

// The same chart with its legend on the left, which moves below when there is no room beside it.
export default {
  ...page,
  config: { ...page.config, legend: { position: 'auto-left' } },
} as typeof page
