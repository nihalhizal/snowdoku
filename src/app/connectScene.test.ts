import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Digit } from '../engine/board.ts'
import { generatePuzzle } from '../engine/generator.ts'
import { createGame } from '../game/game.ts'
import { createGameStore, type GameStore } from '../game/store.ts'
import { createSettingsStore, defaultSettings, type SettingsStore } from '../settings/settings.ts'
import { connectScene } from './connectScene.ts'

const player = vi.hoisted(() => ({
  prepare: vi.fn(),
  unlock: vi.fn(),
  play: vi.fn(),
  close: vi.fn(),
}))
vi.mock('../sound/player.ts', () => ({ createSoundPlayer: () => player }))

const PUZZLE = generatePuzzle(2026, 'easy')
let store: GameStore
let settings: SettingsStore
let stop: () => void

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const never = () => new Promise<never>(() => {})
  store = createGameStore(createGame(PUZZLE), { take: never, takeDaily: never })
  settings = createSettingsStore(defaultSettings(['tr']))
  stop = connectScene(document.createElement('div'), store, settings)
})
afterEach(() => {
  stop()
  vi.useRealTimers()
})

const sounds = () => player.play.mock.calls.map(([sound]) => sound as string)
const solve = () => {
  PUZZLE.solution.forEach((digit, cell) => {
    if (PUZZLE.puzzle[cell] !== 0) return
    store.getState().dispatch({ type: 'select', cell })
    store.getState().dispatch({ type: 'enter', digit: digit as Digit })
  })
}

test('is silent when sound is off, and does not even ask for it', () => {
  settings.getState().change({ sound: false })
  window.dispatchEvent(new Event('pointerup'))
  vi.advanceTimersByTime(10)
  solve()
  expect(player.prepare).not.toHaveBeenCalled()
  expect(player.unlock).not.toHaveBeenCalled()
  expect(sounds()).toEqual([])
})

test('prepares the sound before the first touch', () => {
  expect(player.prepare).not.toHaveBeenCalled()
  vi.advanceTimersByTime(10)
  expect(player.prepare).toHaveBeenCalledTimes(1)
  expect(player.unlock).not.toHaveBeenCalled()
})

test('rings once for each box, and plays the melody instead for the last one', () => {
  solve()
  expect(sounds()).toEqual([...Array<string>(8).fill('box'), 'solved'])
})

test('turning sound on plays a sample', () => {
  settings.getState().change({ sound: false })
  expect(sounds()).toEqual([])
  settings.getState().change({ sound: true })
  expect(sounds()).toEqual(['box'])
})

test('does not ring when a box is undone', () => {
  solve()
  player.play.mockClear()
  store.getState().dispatch({ type: 'undo' })
  expect(sounds()).toEqual([])
})
