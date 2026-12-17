/**
 * What moves in a chart, and where it comes to rest. Paths redrawn frame by
 * frame are shared by `morph` and `sweep`: numbers go from where they are to
 * where they end with an ease-out curve, and each frame draws the `d` of the
 * numbers in between.
 */

/** A mark moved by script: its frame request, the numbers drawn now, and its last frame. */
export interface Running {
  frame: number
  now: number[]
  end: readonly number[]
  /** Draw the last frame. */
  finish(): void
}

/** Every mark moved by script now: tweened paths and counting texts. */
export const running: WeakMap<Element, Running> = /* @__PURE__ */ new WeakMap()

/** Stop the tween of `el`, if any; returns the numbers it had reached. */
export function stop(el: Element): number[] | undefined {
  const current = running.get(el)
  if (current) cancelAnimationFrame(current.frame)
  running.delete(el)
  return current?.now
}

/**
 * Take the numbers from `origin` to `end` over `duration` ms, setting the
 * `d` of `el` to `draw(numbers)` on each frame and to `to` on the last.
 */
export function tween(
  el: Element,
  origin: readonly number[],
  end: readonly number[],
  duration: number,
  draw: (now: number[]) => string,
  to: string,
): void {
  const state: Running = {
    frame: 0,
    now: origin.slice(),
    end,
    finish: () => el.setAttribute('d', to),
  }
  const begin = performance.now()
  const step = (time: number) => {
    const t = Math.min(1, Math.max(0, (time - begin) / duration))
    // Ease out, close to the default --tc-easing (a custom easing is approximated).
    const k = 1 - (1 - t) ** 3
    state.now = end.map((value, i) => (origin[i] as number) + (value - (origin[i] as number)) * k)
    el.setAttribute('d', t < 1 ? draw(state.now) : to)
    if (t < 1) state.frame = requestAnimationFrame(step)
    else running.delete(el)
  }
  running.set(el, state)
  state.frame = requestAnimationFrame(step)
}

/**
 * Run `read` with the chart in `svg` at rest: entrances, transitions and
 * moves by script jump to their end and stay there, and an animation that
 * never ends (a pulse, the dashes of a map line) is left out for as long as
 * `read` runs.
 */
export function atRest<T>(svg: Element, read: () => T): T {
  for (const el of svg.querySelectorAll('path,text')) {
    const current = running.get(el)
    stop(el)
    current?.finish()
  }
  const endless: [Animation, CSSNumberish | null][] = []
  for (const animation of svg.getAnimations?.({ subtree: true }) ?? []) {
    if (animation.effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY) {
      endless.push([animation, animation.currentTime])
      animation.cancel()
    } else animation.finish()
  }
  try {
    return read()
  } finally {
    for (const [animation, time] of endless) {
      animation.play()
      animation.currentTime = time
    }
  }
}
