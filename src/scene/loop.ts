/** After a hiccup the scene slows down instead of jumping ahead. */
const LONGEST_FRAME = 50

/** Calls `onFrame` with the elapsed milliseconds while the tab is visible. Returns a stop function. */
export function runLoop(onFrame: (ms: number) => void): () => void {
  let request = 0

  function start() {
    cancelAnimationFrame(request)
    if (document.hidden) return
    let previous: number | undefined
    const tick = (time: number) => {
      if (previous !== undefined) onFrame(Math.min(LONGEST_FRAME, time - previous))
      previous = time
      request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
  }

  document.addEventListener('visibilitychange', start)
  start()

  return () => {
    document.removeEventListener('visibilitychange', start)
    cancelAnimationFrame(request)
  }
}
