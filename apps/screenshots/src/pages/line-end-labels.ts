import page from './line-multi.ts'

// The same chart with each line named at its end, with its last value, instead of a legend.
export default {
  ...page,
  width: 720,
  config: { ...page.config, legend: false, endLabels: true },
} as typeof page
