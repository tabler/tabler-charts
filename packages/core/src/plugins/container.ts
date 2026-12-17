/**
 * What the library marks on a chart's element, which is the page's. Attributes
 * rather than classes: a page (or React and Vue) that sets the class again
 * takes away every class it did not give, and leaves attributes it does not
 * know. Not `data-tc-*`: those are chart options in the Bootstrap package.
 */
const OVERLAY = 'data-tabler-overlay'
export const LEGEND = 'data-tabler-legend'

/** How many plugins need each marked container. */
const users = /* @__PURE__ */ new WeakMap<Element, number>()

/**
 * Makes a chart's element the positioning context of what a plugin lays over
 * the chart, and returns the function that gives it up. The mark stays until
 * no plugin needs it.
 */
export function useContainer(host: Element): () => void {
  host.setAttribute(OVERLAY, '')
  users.set(host, (users.get(host) ?? 0) + 1)
  return () => {
    const left = (users.get(host) ?? 1) - 1
    users.set(host, left)
    if (!left) host.removeAttribute(OVERLAY)
  }
}

/**
 * Lays a chart's element out in two columns, for a legend beside the chart: at
 * its `start` or its `end`; `null` for a legend that is not beside it. A mark
 * rather than `:has()` in the stylesheet: a selector such as
 * `:where(:has(> .tc-legend…))` matches any element, so the browser checks it
 * again on every change to the page (a hover, a tooltip), which stalls a page
 * of charts.
 */
export function legendBeside(host: Element, side: 'start' | 'end' | null): void {
  if (side) host.setAttribute(LEGEND, side)
  else host.removeAttribute(LEGEND)
}
