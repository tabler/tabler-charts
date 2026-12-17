/** Standalone entry: `import { line } from '@tabler/charts/line'`. */
import { belowColor, seriesLines } from './charts/series-lines.ts'
import { register } from './features.ts'

// Lets bar charts draw `series.type: 'line'` once this module is loaded.
register({ line: { seriesLines, belowColor } })

export type { LineOptions } from './charts/line.ts'
export { line } from './charts/line.ts'
