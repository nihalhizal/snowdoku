import '@fontsource-variable/nunito'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App.tsx'
import { createAppStore } from './app/createAppStore.ts'
import { createSettingsStore, loadSettings, saveSettings } from './settings/settings.ts'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

const settings = createSettingsStore(loadSettings())
settings.subscribe((state) => {
  saveSettings(state.settings)
})

createRoot(root).render(
  <StrictMode>
    <App store={createAppStore(settings.getState().settings)} settings={settings} />
  </StrictMode>,
)
