/**
 * Colors an export can keep: CSS gives a computed color in the space it was
 * mixed in (`oklab(…)`, `color(srgb …)`), and a custom property as the text
 * that was written (`light-dark(…)`). Programs other than browsers draw those
 * black, and the text says nothing outside of the page.
 */

/** A computed sRGB color, in parts of 1, as `rgb(…)`; `undefined` for any other text. */
function srgb(color: string): string | undefined {
  const [, r, g, b, a] =
    /^color\(srgb ([-\d.e]+) ([-\d.e]+) ([-\d.e]+)(?: \/ ([\d.e-]+))?\)$/.exec(color) ?? []
  if (!b) return undefined
  const [red, green, blue] = [r, g, b].map((part) =>
    Math.round(Math.min(1, Math.max(0, Number(part))) * 255),
  )
  return a ? `rgba(${red}, ${green}, ${blue}, ${a})` : `rgb(${red}, ${green}, ${blue})`
}

/**
 * Run `read` with a function that says any color of the chart in `svg` as
 * `rgb(…)`, as the page shows it. Other paints (`none`, `url(…)`), and a
 * color the browser cannot convert, come back as they are.
 */
export function withPlainColors<T>(svg: Element, read: (plain: (color: string) => string) => T): T {
  // Colors are worked out by the browser, on a mark of the chart: in its theme.
  const probe = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g')
  probe.style.setProperty('forced-color-adjust', 'none')
  svg.append(probe)
  const style = getComputedStyle(probe)
  const known = new Map<string, string>()
  const work = (color: string): string => {
    const computed = (value: string) => {
      probe.style.color = ''
      probe.style.color = value
      return probe.style.color ? style.color : ''
    }
    const own = computed(color)
    if (!own || own.startsWith('rgb')) return own || color
    return srgb(own) ?? srgb(computed(`rgb(from ${own} r g b / alpha)`)) ?? own
  }
  try {
    return read((color) => {
      // Written out already, a name, or not a color at all.
      if (!color.includes('(') || /^(rgb|url)/.test(color)) return color
      let plain = known.get(color)
      if (plain === undefined) {
        plain = work(color)
        known.set(color, plain)
      }
      return plain
    })
  } finally {
    probe.remove()
  }
}
