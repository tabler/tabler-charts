/**
 * Label checks shared by the specs, run inside the page (installed with
 * page.addInitScript(installTextChecks) as window.__tcTextIssues): every
 * text of a chart inside its svg, and none on top of another of its kind.
 */
export function installTextChecks(): void {
  ;(window as unknown as { __tcTextIssues: (svg: Element) => string[] }).__tcTextIssues = (
    svg: Element,
  ) => {
    const issues: string[] = []
    const frame = svg.getBoundingClientRect()
    // Some engines (Firefox) count the halo of a label (its stroke) into the text
    // box, and pad it a little: a constant of the font and the stroke. Sideways it
    // is w(a) + w(b) - w(ab), up and down what the font itself does not take.
    const canvas = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D
    const pads = new Map<string, { x: number; y: number }>()
    const padOf = (text: Element) => {
      const { fontWeight, fontSize, fontFamily, stroke, strokeWidth } = getComputedStyle(text)
      const font = `${fontWeight} ${fontSize} ${fontFamily}`
      const key = `${font} ${stroke} ${strokeWidth}`
      const known = pads.get(key)
      if (known) return known
      const probe = document.createElementNS('http://www.w3.org/2000/svg', 'text')
      Object.assign(probe.style, { font, stroke, strokeWidth })
      svg.append(probe)
      const size = (value: string) => {
        probe.textContent = value
        return probe.getBoundingClientRect()
      }
      const all = size('Abcd')
      canvas.font = font
      const line = canvas.measureText('Abcd')
      const pad = {
        x: Math.max(0, (size('Ab').width + size('cd').width - all.width) / 2),
        y: Math.max(0, (all.height - line.fontBoundingBoxAscent - line.fontBoundingBoxDescent) / 2),
      }
      probe.remove()
      pads.set(key, pad)
      return pad
    }
    const box = (text: Element) => {
      const r = text.getBoundingClientRect()
      const pad = padOf(text)
      return new DOMRect(
        r.x + pad.x,
        r.y + pad.y,
        Math.max(0, r.width - pad.x * 2),
        Math.max(0, r.height - pad.y * 2),
      )
    }
    const texts = [...svg.querySelectorAll('text')].filter((t) => t.textContent)
    const kinds = new Map<string, DOMRect[]>()
    for (const text of texts) {
      const r = box(text)
      if (!r.width) continue
      const out = Math.max(
        frame.left - r.left,
        r.right - frame.right,
        frame.top - r.top,
        r.bottom - frame.bottom,
      )
      if (out > 1.5) issues.push(`"${text.textContent}" ${Math.round(out)} px outside`)
      const kind =
        text.closest('.tc-axis')?.getAttribute('class') ?? text.getAttribute('class') ?? ''
      if (/gauge|pie/.test(kind)) continue
      const others = kinds.get(kind) ?? []
      // A text box is taller than its glyphs, by how much depends on the font:
      // touching boxes are fine, sharing a third of their height is not.
      // The height of a label turned 90° (`x.rotate`) runs along x.
      const turned = Math.abs(text.getScreenCTM()?.b ?? 0) > 0.5
      const overlaps = (o: DOMRect) => {
        const x = Math.min(o.right, r.right) - Math.max(o.left, r.left)
        const y = Math.min(o.bottom, r.bottom) - Math.max(o.top, r.top)
        return turned
          ? y > 1 && x > Math.min(o.width, r.width) * 0.3
          : x > 1 && y > Math.min(o.height, r.height) * 0.3
      }
      if (others.some(overlaps)) {
        issues.push(`"${text.textContent}" overlaps a label`)
      }
      kinds.set(kind, [...others, r])
    }
    return issues
  }
}
