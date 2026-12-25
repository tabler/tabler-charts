// Flags from Tabler Flags (@tabler/flags 0.1.1, the rounded variant, MIT), as
// data URLs: an image point with a data URL stays in an exported picture.
import australia from './australia.svg?inline'
import brazil from './brazil.svg?inline'
import canada from './canada.svg?inline'
import france from './france.svg?inline'
import germany from './germany.svg?inline'
import india from './india.svg?inline'
import japan from './japan.svg?inline'
import poland from './poland.svg?inline'
import southAfrica from './south-africa.svg?inline'
import southKorea from './south-korea.svg?inline'
import sweden from './sweden.svg?inline'
import switzerland from './switzerland.svg?inline'
import unitedKingdom from './united-kingdom.svg?inline'
import unitedStates from './united-states.svg?inline'

/** A flag's data URL by the country's English name. */
export const FLAGS: Record<string, string> = {
  Australia: australia,
  Brazil: brazil,
  Canada: canada,
  France: france,
  Germany: germany,
  India: india,
  Japan: japan,
  Poland: poland,
  'South Africa': southAfrica,
  'South Korea': southKorea,
  Sweden: sweden,
  Switzerland: switzerland,
  'United Kingdom': unitedKingdom,
  'United States': unitedStates,
}
