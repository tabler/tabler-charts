/**
 * Arcs that turn to their new angles: a transition of `d` moves each point
 * of a path along a straight line, which bends a slice out of its ring on
 * the way. A path that knows which arc it draws (the `arc` of its node, see
 * `arcNode`) is redrawn frame by frame instead, with the angles and radii
 * in between, so slices grow and shrink around the center. Timed by the
 * path's `transition-duration` (`--tc-duration`), with an ease-out curve.
 */

import { type ArcOptions, arcPathStable } from '../shapes/arc.ts'
import { type Attrs, h, type Props, type VNode } from '../vnode.ts'
import { type Running, running, stop, tween } from './tween.ts'

/**
 * A path drawing this arc, which keeps the arc with it (radii, angles, pad
 * angle, corner radius): out of the markup, for the next render to sweep from.
 */
export function arcNode(name: string, arc: ArcOptions): VNode {
  const node = h('path', { class: name, d: arcPathStable(arc) })
  node.arc = [
    arc.innerRadius,
    arc.outerRadius,
    arc.startAngle,
    arc.endAngle,
    arc.padAngle ?? 0,
    arc.cornerRadius ?? 0,
  ]
  return node
}

/**
 * Take `el` from the arc of its last render, `prev`, to the arc of `next`.
 * Returns the attributes left for the caller to patch (all but `d`, set
 * here frame by frame), or nothing when there is no sweep: not an arc, the
 * same path, no arc to come from, or a chart without transitions.
 */
export function sweep(el: Element, prev: VNode | null, next: VNode): Attrs | undefined {
  const { arc, attrs, count } = next
  if (count) {
    countTo(el, prev?.count?.[0], count)
    return
  }
  // A text that stops counting (a center value of your own) shows its text at once.
  if (el.localName === 'text' && stop(el)) {
    const text = next.children[0]
    if (el.firstChild && typeof text === 'string') el.firstChild.nodeValue = text
  }
  if (!arc || !prev || prev.attrs.d === attrs.d) return
  // An interrupted sweep continues from where the arc is now.
  const origin = stop(el) ?? prev.arc
  // Zero in a chart without transitions (static, resizing, reduced motion).
  const duration = Number.parseFloat(getComputedStyle(el).transitionDuration) * 1000
  if (!origin || !(duration > 0)) return
  tween(
    el,
    origin,
    arc,
    duration,
    ([innerRadius, outerRadius, startAngle, endAngle, padAngle, cornerRadius]) =>
      arcPathStable({
        innerRadius,
        outerRadius,
        startAngle,
        endAngle,
        padAngle,
        cornerRadius,
      } as ArcOptions),
    String(attrs.d),
  )
  return { ...attrs, d: prev.attrs.d as string }
}

/**
 * A text showing `value` in `format`, which keeps its number with it: it
 * counts up from 0 as it comes in, and from the number before on new data.
 */
export function countNode(props: Props, value: number, format: (value: number) => string): VNode {
  const node = h('text', props, format(value))
  node.count = [value, format]
  return node
}

/**
 * Count the text of `el`, which shows the number of `count` already, to it
 * from `from` (0 when it has just come in), frame by frame, as long as
 * `--tc-duration` (half as long again as it comes in, with the ring); at once
 * without motion.
 */
function countTo(
  el: Element,
  from: number | undefined,
  [to, format]: readonly [number, (value: number) => string],
): void {
  const current = running.get(el)
  if (current?.end[0] === to) return
  const start = stop(el)?.[0] ?? from ?? 0
  if (start === to) return
  const entering = from === undefined && !current
  // In-between numbers keep the decimals of the last one: no flicker of digits.
  const places = Math.min(6, (String(to).split('.')[1] ?? '').length)
  const show = (value: number) => {
    if (el.firstChild) el.firstChild.nodeValue = format(value)
  }
  const state: Running = { frame: 0, now: [start], end: [to], finish: () => show(to) }
  // Zero for static charts and reduced motion.
  const read = () => {
    const value = getComputedStyle(el).getPropertyValue('--tc-duration').trim()
    return Number.parseFloat(value) * (value.endsWith('ms') ? 1 : 1000) * (entering ? 1.5 : 1)
  }
  let begin = -1
  let duration = 0
  if (!entering) {
    duration = read()
    if (!(duration > 0)) return
    // At once: the new number must not be painted before the count to it.
    show(Number(start.toFixed(places)))
  }
  const step = (time: number) => {
    if (begin < 0) {
      begin = time
      // A text that comes in is in the page only now.
      if (entering) duration = read()
    }
    const t = duration > 0 ? Math.min(1, (time - begin) / duration) : 1
    const now = start + (to - start) * (1 - (1 - t) ** 3)
    state.now = [now]
    show(t < 1 ? Number(now.toFixed(places)) : to)
    if (t < 1) state.frame = requestAnimationFrame(step)
    else running.delete(el)
  }
  running.set(el, state)
  state.frame = requestAnimationFrame(step)
}

/** Attributes of the value in the middle of a donut or gauge, above its label if it has one. */
export const centerProps = (cls: string, x: number, y: number, label?: string): Props => ({
  class: cls,
  x,
  y,
  dy: label ? '0' : '0.35em',
  'text-anchor': 'middle',
})
