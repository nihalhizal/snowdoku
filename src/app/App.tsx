import type { GameStore } from '../game/store.ts'
import { Game } from '../ui/Game.tsx'
import { GameStoreContext } from '../ui/useGame.ts'
import { SceneLayer } from './SceneLayer.tsx'

export function App({ store }: { store: GameStore }) {
  return (
    <GameStoreContext value={store}>
      <Game scene={<SceneLayer store={store} />} />
    </GameStoreContext>
  )
}
