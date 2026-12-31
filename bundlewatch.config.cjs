/**
 * Size budgets, gzipped, in Bundlewatch's format and units (1 KB = 1024
 * bytes). `pnpm size` builds the .size/ bundles (scripts/bundles.mjs) and
 * checks them offline (scripts/check-size.mjs). Bundlewatch itself is not
 * run: it always uploads the results (to a link shortener, and to its
 * service for comparisons), but this config still works with it. Raise a
 * budget only on purpose.
 */
module.exports = {
  files: [
    // Typical imports, bundled and minified by scripts/bundles.mjs.
    { path: '.size/core-line.js', maxSize: '16.5KB' },
    { path: '.size/core-area.js', maxSize: '16.5KB' },
    { path: '.size/core-bar.js', maxSize: '15.5KB' },
    { path: '.size/core-pie.js', maxSize: '10.25KB' },
    { path: '.size/core-gauge.js', maxSize: '10.25KB' },
    { path: '.size/core-radar.js', maxSize: '10.75KB' },
    { path: '.size/core-sankey.js', maxSize: '9.5KB' },
    { path: '.size/core-parliament.js', maxSize: '8.5KB' },
    { path: '.size/core-percentage-bar.js', maxSize: '7.5KB' },
    { path: '.size/core-waffle.js', maxSize: '8KB' },
    { path: '.size/core-bullet.js', maxSize: '7.5KB' },
    { path: '.size/core-treemap.js', maxSize: '9KB' },
    { path: '.size/core-funnel.js', maxSize: '8.25KB' },
    { path: '.size/core-waterfall.js', maxSize: '13.5KB' },
    { path: '.size/core-radial-bar.js', maxSize: '11.5KB' },
    { path: '.size/core-histogram.js', maxSize: '14.5KB' },
    { path: '.size/core-bump.js', maxSize: '15.5KB' },
    { path: '.size/core-slope.js', maxSize: '15.25KB' },
    { path: '.size/core-range-bar.js', maxSize: '12.25KB' },
    { path: '.size/core-heatmap.js', maxSize: '11.75KB' },
    { path: '.size/core-calendar.js', maxSize: '11KB' },
    { path: '.size/core-scatter.js', maxSize: '12.5KB' },
    { path: '.size/core-sparkline.js', maxSize: '10KB' },
    { path: '.size/core-map.js', maxSize: '13KB' },
    { path: '.size/core-candlestick.js', maxSize: '13.5KB' },
    { path: '.size/core-boxplot.js', maxSize: '13.75KB' },
    { path: '.size/core-line-tooltip-legend.js', maxSize: '20KB' },
    { path: '.size/export-svg-image-download.js', maxSize: '5.75KB' },
    { path: '.size/zoom.js', maxSize: '7KB' },
    // The trend module with what it shares with the charts (it adds about 1.7 KB to a chart).
    { path: '.size/trend.js', maxSize: '4KB' },
    { path: '.size/default-chart-line.js', maxSize: '33.75KB' },
    { path: '.size/ssr-charttostring-line.js', maxSize: '13.25KB' },
    { path: '.size/elements-core-line.js', maxSize: '18.5KB' },
    { path: '.size/elements-every-type.js', maxSize: '76.25KB' },
    { path: '.size/react-linechart.js', maxSize: '35.25KB' },
    { path: '.size/vue-linechart.js', maxSize: '35.25KB' },
    { path: '.size/bootstrap-data-api.js', maxSize: '76.25KB' },
    { path: '.size/everything.js', maxSize: '80.25KB' },
    { path: 'packages/core/dist/style.css', maxSize: '6.25KB' },
    { path: 'packages/elements/dist/tabler-charts.min.js', maxSize: '93.25KB' },
    { path: 'packages/bootstrap/dist/tabler-charts-bootstrap.min.js', maxSize: '93.5KB' },
    { path: 'packages/bootstrap/dist/bootstrap.css', maxSize: '600B' },
    { path: 'packages/bootstrap/dist/tabler.css', maxSize: '600B' },
  ],
  defaultCompression: 'gzip',
  ci: { trackBranches: ['main'] },
}
