import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Difficulty } from '../engine/difficulty.ts'
import { type Action, createGame, type GameState, reduce } from './game.ts'
import type { PuzzleSource } from './puzzleSource.ts'

export interface GameStoreState {
  game: GameState
  /** True while a new game waits for its puzzle. The current game stays playable. */
  preparing: boolean
  dispatch: (action: Action) => void
  newGame: (difficulty: Difficulty) => Promise<void>
}

export type GameStore = StoreApi<GameStoreState>

export function createGameStore(initial: GameState, source: PuzzleSource): GameStore {
  let latestRequest = 0

  return createStore((set) => ({
    game: initial,
    preparing: false,
    dispatch: (action) => {
      set(({ game }) => ({ game: reduce(game, action) }))
    },
    newGame: async (difficulty) => {
      const request = ++latestRequest
      set({ preparing: true })
      const puzzle = await source.take(difficulty)
      if (request !== latestRequest) return
      set(({ game }) => ({
        game: createGame(puzzle, { revealsWrong: game.revealsWrong }),
        preparing: false,
      }))
    },
  }))
}
