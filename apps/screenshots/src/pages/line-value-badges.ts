import page from './line-multi.ts'

// The same chart with its latest values in pills, each in the color of its line.
export default {
  ...page,
  title: 'Life expectancy by 2023',
  config: { ...page.config, valueLabels: { badge: true } },
} as typeof page
