/**
 * Listens for the keys of a chart. `handle` returns whether it used the key,
 * which then does nothing else. Keys held with Ctrl, Cmd or Alt never reach it:
 * they are shortcuts of the browser or the system (zoom the page, go back).
 * With `first` keys are taken on their way down, before the other listeners.
 * Returns a function that stops listening.
 */
export function onKeys(
  target: HTMLElement,
  handle: (event: KeyboardEvent) => boolean,
  first = false,
): () => void {
  const onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || !handle(event)) return
    event.preventDefault()
    if (first) event.stopPropagation()
  }
  target.addEventListener('keydown', onKey, first)
  return () => target.removeEventListener('keydown', onKey, first)
}
