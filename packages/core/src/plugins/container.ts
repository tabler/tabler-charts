/** How many plugins need each container that got its class here. */
const users = /* @__PURE__ */ new WeakMap<Element, number>()

/**
 * Makes a chart's element the positioning context of what a plugin lays over
 * the chart (`.tc-container`), and returns the function that gives it up. The
 * class stays until no plugin needs it; one that was there before is the
 * page's, and stays for good.
 */
export function useContainer(host: Element): () => void {
  const count = users.get(host) ?? 0
  if (!count && host.classList.contains('tc-container')) return () => {}
  host.classList.add('tc-container')
  users.set(host, count + 1)
  return () => {
    const left = (users.get(host) ?? 1) - 1
    users.set(host, left)
    if (!left) host.classList.remove('tc-container')
  }
}
