import { en } from './en.ts'
import { tr } from './tr.ts'

export type Messages = typeof tr
export type Language = 'tr' | 'en'

export const LANGUAGES: readonly Language[] = ['tr', 'en']
export const messages: Record<Language, Messages> = { tr, en }
