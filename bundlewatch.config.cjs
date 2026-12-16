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
    { path: '.size/core-line.js', maxSize: '14.5KB' },
    { path: '.size/core-area.js', maxSize: '14.5KB' },
    { path: '.size/core-bar.js', maxSize: '13.5KB' },
    { path: '.size/core-pie.js', maxSize: '9.25KB' },
    { path: '.size/core-gauge.js', maxSize: '9.25KB' },
    { path: '.size/core-radar.js', maxSize: '9.5KB' },
    { path: '.size/core-sankey.js', maxSize: '8.5KB' },
    { path: '.size/core-parliament.js', maxSize: '7.75KB' },
    { path: '.size/core-percentage-bar.js', maxSize: '6.75KB' },
    { path: '.size/core-bullet.js', maxSize: '6.75KB' },
    { path: '.size/core-treemap.js', maxSize: '8KB' },
    { path: '.size/core-funnel.js', maxSize: '7.25KB' },
    { path: '.size/core-range-bar.js', maxSize: '10.75KB' },
    { path: '.size/core-heatmap.js', maxSize: '9.25KB' },
    { path: '.size/core-calendar.js', maxSize: '9.75KB' },
    { path: '.size/core-scatter.js', maxSize: '10.25KB' },
    { path: '.size/core-sparkline.js', maxSize: '8.75KB' },
    { path: '.size/core-map.js', maxSize: '11.25KB' },
    { path: '.size/core-candlestick.js', maxSize: '11.75KB' },
    { path: '.size/core-line-tooltip-legend.js', maxSize: '17.5KB' },
    { path: '.size/export-svg-image-download.js', maxSize: '3.25KB' },
    { path: '.size/zoom.js', maxSize: '5.1KB' },
    { path: '.size/default-chart-line.js', maxSize: '28.25KB' },
    { path: '.size/ssr-charttostring-line.js', maxSize: '11.75KB' },
    { path: '.size/elements-core-line.js', maxSize: '16.25KB' },
    { path: '.size/elements-every-type.js', maxSize: '59.5KB' },
    { path: '.size/react-linechart.js', maxSize: '29.5KB' },
    { path: '.size/vue-linechart.js', maxSize: '29.5KB' },
    { path: '.size/bootstrap-data-api.js', maxSize: '59.5KB' },
    { path: '.size/everything.js', maxSize: '61.75KB' },
    // Shipped as they are.
    { path: 'packages/core/dist/style.css', maxSize: '5.5KB' },
    { path: 'packages/elements/dist/tabler-charts.min.js', maxSize: '73.25KB' },
    { path: 'packages/bootstrap/dist/tabler-charts-bootstrap.min.js', maxSize: '73.25KB' },
    { path: 'packages/bootstrap/dist/bootstrap.css', maxSize: '600B' },
    { path: 'packages/bootstrap/dist/tabler.css', maxSize: '600B' },
  ],
  defaultCompression: 'gzip',
  ci: { trackBranches: ['main'] },
}
