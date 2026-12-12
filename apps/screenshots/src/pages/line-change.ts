import page from './line-multi.ts'

// The same chart named at the end of its lines, with the change since 1950.
export default {
  ...page,
  title: 'Life expectancy since 1950',
  width: 760,
  config: { ...page.config, legend: false, endLabels: { change: true } },
} as typeof page
