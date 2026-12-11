import page from './line.ts'

// The same chart with callouts: a point's label in a box, a line leading back to it.
export default {
  ...page,
  config: {
    ...page.config,
    valueLabels: false,
    annotations: [
      { x: '2011', y: 157, label: 'Solar halves in two years', callout: true },
      { x: '2021', y: 36, label: 'Record low: $36', callout: true },
    ],
  },
} as typeof page
