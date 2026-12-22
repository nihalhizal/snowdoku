import type { GameStore } from '../game/store.ts'
import type { Settings, SettingsStore } from '../settings/settings.ts'

/** Applies the settings that reach beyond the UI, now and after every change. */
export function connectSettings(settings: SettingsStore, game: GameStore): () => void {
  const apply = ({ language, revealsWrong }: Settings) => {
    document.documentElement.lang = language
    game.getState().dispatch({ type: 'revealWrong', value: revealsWrong })
  }
  apply(settings.getState().settings)
  return settings.subscribe((state) => {
    apply(state.settings)
  })
}
