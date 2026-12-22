import { expect, test } from 'vitest'
import { defaultSettings, parseSettings } from './settings.ts'

const defaults = defaultSettings(['tr-TR'])

test.each([
  [['tr-TR', 'en-US'], 'tr'],
  [['de-DE', 'tr'], 'tr'],
  [['en-GB'], 'en'],
  [['ja'], 'en'],
  [[], 'en'],
])('speaks the first language of %j that it knows', (languages, expected) => {
  expect(defaultSettings(languages).language).toBe(expected)
})

test('restores what was saved', () => {
  const settings = { ...defaults, language: 'en', calmScene: true, revealsWrong: false } as const
  expect(parseSettings(JSON.stringify(settings), defaults)).toEqual(settings)
})

test('replaces only the damaged fields', () => {
  const text = '{"language":"xx","calmScene":true,"vibration":"yes"}'
  expect(parseSettings(text, defaults)).toEqual({ ...defaults, calmScene: true })
})

test.each([null, 'null', '{', '[]', '5'])('falls back to the defaults for %j', (text) => {
  expect(parseSettings(text, defaults)).toEqual(defaults)
})
