import { createContext, use } from 'react'
import { useStore } from 'zustand'
import type { GameStore, GameStoreState } from '../game/store.ts'

export const GameStoreContext = createContext<GameStore | null>(null)

export function useGameStore(): GameStore {
  const store = use(GameStoreContext)
  if (!store) throw new Error('GameStoreContext is missing')
  return store
}

/** Subscribes to a slice of the store. The component re-renders only when the slice changes. */
export const useGame = <T>(selector: (state: GameStoreState) => T): T =>
  useStore(useGameStore(), selector)
