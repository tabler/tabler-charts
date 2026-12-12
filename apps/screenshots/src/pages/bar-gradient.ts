import page from './bar.ts'

// The same chart with gradient bars: full color at the data end, fading toward zero.
export default {
  ...page,
  config: { ...page.config, fill: 'gradient' },
} as typeof page
