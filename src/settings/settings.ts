import { createStore, type StoreApi } from 'zustand/vanilla'
import { type Language, LANGUAGES } from '../i18n/messages.ts'

export interface Settings {
  language: Language
  /** Shows wrong digits that clash with nothing. Off for players who see that as a hint. */
  revealsWrong: boolean
  /** Holds the scene still, like the system's reduced motion setting. */
  calmScene: boolean
  sound: boolean
  vibration: boolean
  /** Digits and letters work anywhere on the page, not only on the board (WCAG 2.1.4). */
  shortcuts: boolean
}

export interface SettingsState {
  settings: Settings
  change: (changes: Partial<Settings>) => void
}

export type SettingsStore = StoreApi<SettingsState>

const KEY = 'snowdoku:settings'

export function defaultSettings(languages: readonly string[]): Settings {
  const known = languages
    .map((tag) => LANGUAGES.find((language) => tag.toLowerCase().startsWith(language)))
    .find((language) => language !== undefined)
  return {
    language: known ?? 'en',
    revealsWrong: true,
    calmScene: false,
    sound: false,
    vibration: true,
    shortcuts: true,
  }
}

/** Takes every valid field of the text, and the default for the rest. */
export function parseSettings(text: string | null, defaults: Settings): Settings {
  let saved: Partial<Record<keyof Settings, unknown>>
  try {
    saved = (JSON.parse(text ?? '{}') ?? {}) as typeof saved
  } catch {
    return defaults
  }
  const flag = (name: Exclude<keyof Settings, 'language'>) => {
    const value = saved[name]
    return typeof value === 'boolean' ? value : defaults[name]
  }
  return {
    language: LANGUAGES.find((language) => language === saved.language) ?? defaults.language,
    revealsWrong: flag('revealsWrong'),
    calmScene: flag('calmScene'),
    sound: flag('sound'),
    vibration: flag('vibration'),
    shortcuts: flag('shortcuts'),
  }
}

/** Storage can be blocked. Settings then last until the page closes. */
export function loadSettings(): Settings {
  const defaults = defaultSettings(navigator.languages)
  try {
    return parseSettings(localStorage.getItem(KEY), defaults)
  } catch {
    return defaults
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // Nothing useful to do.
  }
}

export const createSettingsStore = (initial: Settings): SettingsStore =>
  createStore((set) => ({
    settings: initial,
    change: (changes) => {
      set(({ settings }) => ({ settings: { ...settings, ...changes } }))
    },
  }))
