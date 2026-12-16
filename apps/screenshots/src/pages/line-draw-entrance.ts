import page from './line-multi.ts'

// The same chart tracing its lines like a pen as it comes in.
export default {
  ...page,
  config: { ...page.config, entrance: 'draw' },
  gif: { to: 1200, hold: 2000 },
} as typeof page
