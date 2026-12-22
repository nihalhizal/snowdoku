import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Difficulty } from '../engine/difficulty.ts'
import { dateKey } from './daily.ts'
import { type Action, createGame, type GameState, reduce } from './game.ts'
import type { PuzzleSource } from './puzzleSource.ts'

export interface GameStoreState {
  game: GameState
  /** True while a new game waits for its puzzle. The current game stays playable. */
  preparing: boolean
  dispatch: (action: Action) => void
  newGame: (choice: Difficulty | 'daily') => Promise<void>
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
    newGame: async (choice) => {
      const request = ++latestRequest
      set({ preparing: true })
      const today = dateKey(new Date())
      const daily = choice === 'daily' ? today : null
      const puzzle = await (choice === 'daily' ? source.takeDaily(today) : source.take(choice))
      if (request !== latestRequest) return
      const notice = { kind: daily ? 'dailyReady' : 'newGame' } as const
      set(({ game }) => ({
        game: createGame(puzzle, { notice, daily, revealsWrong: game.revealsWrong }),
        preparing: false,
      }))
    },
  }))
}
