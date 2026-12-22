import type { GameStore } from '../game/store.ts'
import { Game } from '../ui/Game.tsx'
import { GameStoreContext } from '../ui/useGame.ts'

export function App({ store }: { store: GameStore }) {
  return (
    <GameStoreContext value={store}>
      <Game />
    </GameStoreContext>
  )
}
