/**
 * Standalone entry: `import '@tabler/charts/icons'` enables `icon` on series,
 * slices and rings (a logo or a flag beside each name) on the core.
 */
import { iconMark, iconRoom, iconsOf } from './charts/icons.ts'
import { register } from './features.ts'

register({ icons: { mark: iconMark, room: iconRoom, of: iconsOf } })

export type { Icon, IconPath, IconShape } from './charts/icons.ts'
export { iconMark, iconRoom, iconsOf }
