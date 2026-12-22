import { createContext, use } from 'react'
import { useStore } from 'zustand'
import { messages } from '../i18n/messages.ts'
import type { SettingsState, SettingsStore } from '../settings/settings.ts'

export const SettingsContext = createContext<SettingsStore | null>(null)

export function useSettingsStore(): SettingsStore {
  const store = use(SettingsContext)
  if (!store) throw new Error('SettingsContext is missing')
  return store
}

export const useSettings = <T>(selector: (state: SettingsState) => T): T =>
  useStore(useSettingsStore(), selector)

/** All text of the UI, in the player's language. */
export const useMessages = () => messages[useSettings(({ settings }) => settings.language)]
