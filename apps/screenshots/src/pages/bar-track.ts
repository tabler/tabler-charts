import page from './bar.ts'

// The same chart with tracks: every bar stands in a rail across the whole value axis.
export default {
  ...page,
  config: { ...page.config, track: true },
} as typeof page
