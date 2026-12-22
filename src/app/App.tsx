import { useEffect } from 'react'
import type { GameStore } from '../game/store.ts'
import type { SettingsStore } from '../settings/settings.ts'
import { Game } from '../ui/Game.tsx'
import { GameStoreContext } from '../ui/useGame.ts'
import { SettingsContext } from '../ui/useSettings.ts'
import { connectSettings } from './connectSettings.ts'
import { SceneLayer } from './SceneLayer.tsx'

export function App({ store, settings }: { store: GameStore; settings: SettingsStore }) {
  useEffect(() => connectSettings(settings, store), [settings, store])

  return (
    <SettingsContext value={settings}>
      <GameStoreContext value={store}>
        <Game scene={<SceneLayer store={store} settings={settings} />} />
      </GameStoreContext>
    </SettingsContext>
  )
}
