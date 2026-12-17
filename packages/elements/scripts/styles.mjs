/**
 * The core stylesheet as strings for the element builds: `page` for the
 * document (the CDN build injects it) and `shadow` for a shadow root, where
 * the token blocks move from :root to :host (and [data-theme] on the element
 * itself switches themes). Minified with lightningcss, without targets.
 */
import { readFileSync } from 'node:fs'
import { transform } from 'lightningcss'

const source = () => readFileSync(new URL('../../core/src/style.css', import.meta.url), 'utf8')

const minify = (code) =>
  transform({ filename: 'style.css', code: Buffer.from(code), minify: true }).code.toString()

/** Replace `from` with `to`, failing loudly when the core stylesheet changed shape. */
function swap(css, from, to) {
  if (!css.includes(from)) throw new Error(`shadow styles: selector not found: ${from}`)
  return css.replaceAll(from, to)
}

export function pageStyles() {
  return minify(source())
}

export function shadowStyles() {
  let css = source()
  // data-theme on the element wins; data-tc-theme is the theme of its nearest
  // themed ancestor, set by the shadow mode (no browser but Chromium has
  // :host-context(), and custom properties set by page CSS stop at :host).
  css = swap(
    css,
    ':where(:root),\n:where([data-theme="light"])',
    ':host,\n:host([data-theme="light"]),\n:host([data-tc-theme="light"])',
  )
  css = swap(
    css,
    ':where(:root:not([data-theme="light"]))',
    ':host(:not([data-theme="light"]):not([data-tc-theme="light"]))',
  )
  css = swap(
    css,
    ':where([data-theme="dark"]) {',
    ':host([data-theme="dark"]),\n:host([data-tc-theme="dark"]) {',
  )
  // The page sets tokens on the element, not on the container inside: so do the types.
  for (const type of ['sankey', 'sparkline']) {
    css = swap(css, `:where(:has(> .tc-chart-${type}))`, `:host([type="${type}"])`)
  }
  // Custom elements are inline by default.
  return minify(`:host{display:block}${css}`)
}
