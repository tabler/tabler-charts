import type { Chart } from '../chart.ts'
import type { Point } from './plot.ts'

/** How far a pointer has to move, in pixels, before a press becomes a drag and stops being a click. */
const DRAG_THRESHOLD = 4

/** What a plugin makes of the presses on a chart, in coordinates of its own choice. */
export interface GestureHandlers {
  /** Where an event is, or `undefined` when there is nothing to drag. */
  at(event: PointerEvent): Point | undefined
  /** How far apart two points are, as far as the plugin cares (along one axis, or both). */
  distance(a: Point, b: Point): number
  /**
   * A pointer goes down; `false` leaves it alone. `first` is unset for a
   * second finger, which turns the drag into a pinch.
   */
  press(at: Point, event: PointerEvent, first: boolean): boolean
  /** One pointer drags, from where it was last seen. */
  drag(now: Point, previous: Point): void
  /** Two fingers pinch: how much further apart they are, and the point between them. Without it, one pointer at a time. */
  pinch?(factor: number, middle: Point): void
  /** A pointer goes up after a drag (not when the browser takes it away, e.g. to scroll). */
  drop?(at: Point): void
  /** The last pointer is gone. */
  end?(dragged: boolean): void
}

export interface Gestures {
  /** Whether a drag or a pinch is under way. */
  active(): boolean
  destroy(): void
}

/**
 * Drags and pinches on a chart. A press that barely moves stays a click and
 * reaches the chart as one; once it is a drag, the highlight and the tooltip
 * stay out of it, its moves are followed past the edge of the chart, and the
 * click that ends it is not a click on the chart.
 */
export function gestures(chart: Chart<object>, on: GestureHandlers): Gestures {
  const host = chart.element
  const doc = host.ownerDocument
  /** Pointers that are down, with where each was last seen. */
  const pointers = new Map<number, Point>()
  /** Whether they have moved; kept after the last one is up, for the click that follows. */
  let dragged = false

  const listen = (add: boolean) => {
    for (const type of ['pointerup', 'pointercancel'] as const) {
      if (add) doc.addEventListener(type, onEnd)
      else doc.removeEventListener(type, onEnd)
    }
  }
  const onEnd = (event: PointerEvent) => {
    const last = pointers.get(event.pointerId)
    if (!last) return
    pointers.delete(event.pointerId)
    if (dragged && event.type === 'pointerup') on.drop?.(last)
    if (pointers.size) return
    listen(false)
    on.end?.(dragged)
  }
  const onDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const first = !pointers.size
    if (!first && !on.pinch) return
    const at = on.at(event)
    if (!at || !on.press(at, event, first)) return
    if (first) dragged = false
    pointers.set(event.pointerId, at)
    listen(true)
  }
  const onMove = (event: PointerEvent) => {
    const previous = pointers.get(event.pointerId)
    const now = previous && on.at(event)
    if (!previous || !now) return
    if (!dragged) {
      if (pointers.size === 1 && on.distance(now, previous) < DRAG_THRESHOLD) return
      dragged = true
      // Capturing throws for a pointer the browser does not know, which is
      // what an event made in a script has.
      try {
        host.querySelector(':scope > svg.tc-chart')?.setPointerCapture(event.pointerId)
      } catch {
        // The drag still works while the pointer stays over the chart.
      }
    }
    event.stopPropagation()
    chart.clearHighlight()
    pointers.set(event.pointerId, now)
    if (pointers.size === 1) {
      on.drag(now, previous)
      return
    }
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1] as Point
    const before = on.distance(previous, other)
    const after = on.distance(now, other)
    if (before > 0 && after > 0)
      on.pinch?.(after / before, [(now[0] + other[0]) / 2, (now[1] + other[1]) / 2])
  }
  const onClick = (event: MouseEvent) => {
    if (dragged) event.stopPropagation()
    dragged = false
  }

  // Moves and clicks are taken on their way down, before they reach the highlight.
  host.addEventListener('pointermove', onMove, true)
  host.addEventListener('click', onClick, true)
  host.addEventListener('pointerdown', onDown)
  return {
    active: () => dragged && pointers.size > 0,
    destroy() {
      host.removeEventListener('pointermove', onMove, true)
      host.removeEventListener('click', onClick, true)
      host.removeEventListener('pointerdown', onDown)
      listen(false)
    },
  }
}
