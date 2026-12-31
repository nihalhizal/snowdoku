import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Difficulty } from '../engine/difficulty.ts'
import { type Action, createGame, type GameState, reduce } from './game.ts'
import type { PuzzleSource } from './puzzleSource.ts'
import { isInProgress } from './selectors.ts'

export interface GameStoreState {
  game: GameState
  /** True while a new game waits for its puzzle. The current game stays playable. */
  preparing: boolean
  /** The player was away. Time stands still until `resume`. */
  paused: boolean
  dispatch: (action: Action) => void
  /** Does nothing without a game in progress: there is nothing to come back to. */
  pause: () => void
  resume: () => void
  newGame: (difficulty: Difficulty) => Promise<void>
}

export type GameStore = StoreApi<GameStoreState>

export function createGameStore(initial: GameState, source: PuzzleSource): GameStore {
  let latestRequest = 0

  return createStore((set) => ({
    game: initial,
    preparing: false,
    // A game that was saved earlier.
    paused: isInProgress(initial),
    dispatch: (action) => {
      set(({ game }) => ({ game: reduce(game, action) }))
    },
    pause: () => {
      set(({ game, paused }) => ({ paused: paused || isInProgress(game) }))
    },
    resume: () => {
      set({ paused: false })
    },
    newGame: async (difficulty) => {
      const request = ++latestRequest
      set({ preparing: true })
      const puzzle = await source.take(difficulty)
      if (request !== latestRequest) return
      set(({ game }) => ({
        game: createGame(puzzle, { revealsWrong: game.revealsWrong }),
        preparing: false,
        paused: false,
      }))
    },
  }))
}
