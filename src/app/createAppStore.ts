import { generatePuzzle } from '../engine/generator.ts'
import { createGame } from '../game/game.ts'
import { loadGame, saveGame } from '../game/persistence.ts'
import { createPuzzleSource } from '../game/puzzleSource.ts'
import { randomSeed } from '../game/randomSeed.ts'
import { createGameStore, type GameStore } from '../game/store.ts'
import type { Settings } from '../settings/settings.ts'
import { createWorkerGenerator } from '../game/workerGenerator.ts'

/** Continues the saved game, or starts an easy one, and saves every change. */
export function createAppStore({ revealsWrong }: Settings): GameStore {
  // Easy puzzles take about 1 ms, so the first game does not wait for the worker.
  const game =
    loadGame() ?? createGame(generatePuzzle(randomSeed(), 'easy'), { notice: { kind: 'welcome' } })
  const store = createGameStore(
    { ...game, revealsWrong },
    createPuzzleSource(createWorkerGenerator()),
  )

  store.subscribe(({ game }, { game: previous }) => {
    // A save can hold 200 undo steps. That is too much to write for every second that passes.
    if (game !== previous && game.seconds !== previous.seconds + 1) saveGame(game)
  })
  // The last moment that phones announce before they close a page.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveGame(store.getState().game)
  })
  return store
}
