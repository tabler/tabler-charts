import page from './bar-value-labels.ts'

// The same chart growing its bars one after another (`--tc-stagger`).
export default {
  ...page,
  config: { ...page.config, valueLabels: false },
  gif: { to: 700, hold: 2000 },
} as typeof page
