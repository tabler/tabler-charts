import page from './line.ts'

// The same chart with glowing lines: a soft blur of each line's color under it.
export default {
  ...page,
  config: { ...page.config, glow: true },
} as typeof page
