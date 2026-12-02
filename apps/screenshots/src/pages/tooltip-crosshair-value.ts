import page from './line-rating.ts'

// The same chart, hovered with `crosshair: { value: true }`: a line through the
// pointer and the value under it on the value axis.
export default {
  ...page,
  config: { ...page.config, crosshair: { value: true } },
  hover: { x: 0.62, y: 0.42 },
}
