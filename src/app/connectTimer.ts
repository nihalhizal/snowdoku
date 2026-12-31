import type { GameStore } from '../game/store.ts'

/** Counts the seconds of play. Leaving the page pauses the game until the player resumes it. */
export function connectTimer(store: GameStore): () => void {
  const timer = setInterval(() => {
    const { paused, dispatch } = store.getState()
    if (!document.hidden && !paused) dispatch({ type: 'tick' })
  }, 1000)
  const onVisibilityChange = () => {
    if (document.hidden) store.getState().pause()
  }
  document.addEventListener('visibilitychange', onVisibilityChange)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }
}
