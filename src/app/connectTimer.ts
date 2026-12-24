import type { GameStore } from '../game/store.ts'

/** Counts the seconds of play. Time stands still while the page is hidden. */
export function connectTimer(store: GameStore): () => void {
  const timer = setInterval(() => {
    if (!document.hidden) store.getState().dispatch({ type: 'tick' })
  }, 1000)
  return () => {
    clearInterval(timer)
  }
}
