import page from './line-points.ts'

// The same chart, hovered with `activePoints: false`: the crosshair and the
// tooltip, and no extra dot on points the chart already draws.
export default {
  ...page,
  config: { ...page.config, activePoints: false },
  hover: { x: 0.53, y: 0.62 },
}
