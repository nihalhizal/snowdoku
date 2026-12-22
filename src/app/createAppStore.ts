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

  store.subscribe((state, previous) => {
    if (state.game !== previous.game) saveGame(state.game)
  })
  return store
}
