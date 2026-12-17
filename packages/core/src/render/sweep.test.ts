// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { features } from '../features.ts'
import { h } from '../vnode.ts'
import { render } from './dom.ts'
import { arcNode, countNode, sweep } from './sweep.ts'
import { atRest } from './tween.ts'

/** Frames requested so far, run by hand at chosen times. */
let frames: FrameRequestCallback[] = []
let now = 0

/** Run the pending frames at `time` ms. */
function tick(time: number) {
  now = time
  const pending = frames
  frames = []
  for (const frame of pending) frame(time)
}

const arc = (startAngle: number, endAngle: number) => ({
  innerRadius: 60,
  outerRadius: 100,
  startAngle,
  endAngle,
  padAngle: 0.02,
  cornerRadius: 4,
})
const node = (startAngle: number, endAngle: number) =>
  arcNode('tc-slice', arc(startAngle, endAngle))
const d = (startAngle: number, endAngle: number) => String(node(startAngle, endAngle).attrs.d)
const path = (d: string) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  el.setAttribute('d', d)
  return el
}
/** Farthest any point of the path lies from the center. */
const reach = (d: string) => {
  const points = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)(?=[A-Z]|$)/g)]
  return Math.max(...points.map((p) => Math.hypot(Number(p[1]), Number(p[2]))))
}

let duration = '0.4s'

beforeEach(() => {
  frames = []
  now = 0
  duration = '0.4s'
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.push(callback)
    return frames.length
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames[id - 1] = () => {}
  })
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    () =>
      ({
        transitionDuration: duration,
        getPropertyValue: (name: string) => (name === '--tc-duration' ? duration : ''),
      }) as CSSStyleDeclaration,
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('sweep()', () => {
  test('draws the arcs in between, on the ring', () => {
    const el = path(d(0, 1))
    // The attributes left to patch: all of them, but the path as it is.
    expect(sweep(el, node(0, 1), node(2, 4.5))).toEqual({ class: 'tc-slice', d: d(0, 1) })
    tick(0)
    expect(el.getAttribute('d')).toBe(d(0, 1))
    tick(200)
    // Ease out: 87.5% of the way at half the time.
    expect(el.getAttribute('d')).toBe(d(1.75, 4.0625))
    // A slice in between is still a slice of the ring: nothing bends inside it.
    expect(reach(el.getAttribute('d') as string)).toBeCloseTo(100, 1)
    tick(400)
    expect(el.getAttribute('d')).toBe(d(2, 4.5))
    expect(frames).toHaveLength(0)
  })

  test('an interrupted sweep continues from where the arc is', () => {
    const el = path(d(0, 1))
    sweep(el, node(0, 1), node(2, 4.5))
    tick(0)
    tick(200)
    expect(sweep(el, node(2, 4.5), node(0, 1))).toBeDefined()
    tick(200)
    expect(el.getAttribute('d')).toBe(d(1.75, 4.0625))
    tick(600)
    expect(el.getAttribute('d')).toBe(d(0, 1))
  })

  test('leaves other paths, and charts without transitions, to the caller', () => {
    const el = path(d(0, 1))
    const plain = (node: ReturnType<typeof arcNode>) => ({ ...node, arc: undefined })
    // Not an arc, no arc to come from, the same path.
    expect(sweep(el, node(0, 1), plain(node(2, 4.5)))).toBeUndefined()
    expect(sweep(el, plain(node(0, 1)), node(2, 4.5))).toBeUndefined()
    expect(sweep(el, node(0, 1), node(0, 1))).toBeUndefined()
    duration = '0s'
    expect(sweep(el, node(0, 1), node(2, 4.5))).toBeUndefined()
    duration = ''
    expect(sweep(el, node(0, 1), node(2, 4.5))).toBeUndefined()
    expect(frames).toHaveLength(0)
  })

  test('a sweep that is running stops when the path is set without one', () => {
    const el = path(d(0, 1))
    sweep(el, node(0, 1), node(2, 4.5))
    duration = '0s'
    expect(sweep(el, node(2, 4.5), node(3, 4))).toBeUndefined()
    el.setAttribute('d', 'M0,0')
    tick(200)
    expect(el.getAttribute('d')).toBe('M0,0')
  })
})

describe('counting texts', () => {
  const format = (v: number) => `${v} kg`
  const text = (content: string) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'text')
    el.textContent = content
    return el
  }

  test('a new text counts up from 0, half as long again as a change', () => {
    const el = text('100 kg')
    expect(sweep(el, null, countNode({}, 100, format))).toBeUndefined()
    tick(0)
    expect(el.textContent).toBe('0 kg')
    tick(300)
    // Halfway through 600 ms, ease-out: well past half.
    expect(el.textContent).toBe('88 kg')
    tick(600)
    expect(el.textContent).toBe('100 kg')
    expect(frames).toHaveLength(0)
  })

  test('new data counts from the number before, keeping the decimals of the last one', () => {
    const el = text('2.5 kg')
    sweep(el, countNode({}, 1, format), countNode({}, 2.5, format))
    tick(0)
    tick(200)
    expect(el.textContent).toBe('2.3 kg')
    tick(400)
    expect(el.textContent).toBe('2.5 kg')
  })

  test('an interrupted count goes on from where it is; the same number does not restart it', () => {
    const el = text('10 kg')
    sweep(el, countNode({}, 0, format), countNode({}, 10, format))
    tick(0)
    tick(200)
    expect(el.textContent).toBe('9 kg')
    sweep(el, countNode({}, 10, format), countNode({}, 10, format))
    expect(frames).toHaveLength(1)
    sweep(el, countNode({}, 10, format), countNode({}, 0, format))
    tick(200)
    expect(el.textContent).toBe('9 kg')
    tick(600)
    expect(el.textContent).toBe('0 kg')
  })

  test('without motion, or for a text of its own, it shows the end at once', () => {
    duration = '0s'
    const el = text('5 kg')
    sweep(el, null, countNode({}, 5, format))
    tick(0)
    expect(el.textContent).toBe('5 kg')
    duration = '0.4s'
    sweep(el, countNode({}, 5, format), countNode({}, 9, format))
    tick(0)
    tick(100)
    const own = countNode({}, 0, format)
    sweep(el, countNode({}, 9, format), { ...own, count: undefined, children: ['Mine'] })
    expect(el.textContent).toBe('Mine')
    tick(400)
    expect(el.textContent).toBe('Mine')
  })
})

test('the DOM patcher counts a text up as it comes in, and to new numbers', () => {
  const installed = features.sweep
  features.sweep = sweep
  const container = document.createElement('div')
  const tree = (value: number) => h('svg', null, countNode({ class: 'v' }, value, String))
  render(container, tree(40))
  const value = () => container.querySelector('.v')?.textContent
  tick(0)
  expect(value()).toBe('0')
  tick(600)
  expect(value()).toBe('40')
  // The new number is never shown before the count to it starts.
  render(container, tree(80))
  expect(value()).toBe('40')
  tick(600)
  expect(value()).toBe('40')
  tick(800)
  expect(value()).toBe('75')
  tick(1000)
  expect(value()).toBe('80')
  // Interrupted, it goes on from the number shown.
  render(container, tree(0))
  tick(1000)
  tick(1200)
  expect(value()).toBe('10')
  render(container, tree(100))
  expect(value()).toBe('10')
  tick(1200)
  tick(1600)
  expect(value()).toBe('100')
  // Without motion the new number is there at once, with no frame to wait for.
  duration = '0s'
  render(container, tree(7))
  expect(value()).toBe('7')
  expect(frames).toHaveLength(0)
  features.sweep = installed
})

describe('atRest()', () => {
  const svgWith = (...children: Element[]) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.append(...children)
    return svg
  }

  test('a sweep and a count jump to their end and stay there', () => {
    const el = path(d(0, 1))
    sweep(el, node(0, 1), node(0, 3))
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text')
    text.textContent = '1,000'
    const count = (value: number) => countNode({}, value, (v) => v.toLocaleString('en-US'))
    sweep(text, count(1000), count(5000))
    tick(100)
    const svg = svgWith(el, text)
    expect(el.getAttribute('d')).not.toBe(d(0, 3))
    expect(atRest(svg, () => [el.getAttribute('d'), text.textContent])).toEqual([d(0, 3), '5,000'])
    tick(200)
    expect([el.getAttribute('d'), text.textContent]).toEqual([d(0, 3), '5,000'])
  })

  test('an endless animation is left out while reading, and goes on from where it was', () => {
    const log: string[] = []
    const animation = (name: string, endTime: number) => ({
      currentTime: 70,
      effect: { getComputedTiming: () => ({ endTime }) },
      finish: () => log.push(`${name} finish`),
      cancel() {
        this.currentTime = 0
        log.push(`${name} cancel`)
      },
      play: () => log.push(`${name} play`),
    })
    const entrance = animation('entrance', 400)
    const pulse = animation('pulse', Number.POSITIVE_INFINITY)
    const svg = Object.assign(svgWith(), { getAnimations: () => [entrance, pulse] })
    expect(() =>
      atRest(svg as never, () => {
        log.push('read')
        throw new Error('no')
      }),
    ).toThrow('no')
    expect(log).toEqual(['entrance finish', 'pulse cancel', 'read', 'pulse play'])
    expect(pulse.currentTime).toBe(70)
  })
})
