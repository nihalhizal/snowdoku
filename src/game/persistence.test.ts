import { expect, test } from 'vitest'
import { generatePuzzle } from '../engine/generator.ts'
import { type Action, createGame, reduce } from './game.ts'
import { parseGame, serializeGame } from './persistence.ts'

const actions: Action[] = [
  { type: 'enter', digit: 1 },
  { type: 'enter', digit: 2 },
  { type: 'undo' },
  { type: 'move', rows: 1, columns: 0 },
  { type: 'toggleNoteMode' },
]
const game = actions.reduce(reduce, createGame(generatePuzzle(2026, 'easy')))

/** Saves the game, changes the parsed JSON, and turns it back into text. */
function tamper(change: (saved: { version: number; game: Record<string, unknown> }) => void) {
  const saved = JSON.parse(serializeGame(game)) as Parameters<typeof change>[0]
  change(saved)
  return JSON.stringify(saved)
}

test('restores the whole game, including undo history, and greets the player again', () => {
  expect(parseGame(serializeGame(game))).toEqual({ ...game, notice: { kind: 'welcome' } })
})

test.each<[string, string | null]>([
  ['nothing', null],
  ['broken JSON', '{"version":1,'],
  ['another version', tamper((saved) => (saved.version = 99))],
  ['a missing field', tamper((saved) => delete saved.game.notes)],
  ['a short board', tamper((saved) => (saved.game.values = [1, 2, 3]))],
  [
    'an impossible digit',
    tamper((saved) => (saved.game.values = Array.from({ length: 81 }, () => 12))),
  ],
  ['a selection off the board', tamper((saved) => (saved.game.selected = 81))],
  ['changed clues', tamper((saved) => (saved.game.values = Array.from({ length: 81 }, () => 0)))],
  ['a damaged history', tamper((saved) => (saved.game.past = [{}]))],
])('ignores %s', (_, text) => {
  expect(parseGame(text)).toBeNull()
})

test('still reads a daily puzzle, from when there was one', () => {
  const daily = tamper((saved) => (saved.game.daily = '2026-12-22'))
  expect(parseGame(daily)?.puzzle).toEqual(game.puzzle)
})

test('keeps the time, and counts from zero for saves from before it', () => {
  expect(parseGame(serializeGame({ ...game, seconds: 75 }))?.seconds).toBe(75)
  expect(parseGame(tamper((saved) => delete saved.game.seconds))?.seconds).toBe(0)
  expect(parseGame(tamper((saved) => (saved.game.seconds = -1)))).toBeNull()
})

test('starts the time again for a puzzle without moves', () => {
  const untouched = { ...createGame(generatePuzzle(2026, 'easy')), seconds: 75 }
  expect(parseGame(serializeGame(untouched))?.seconds).toBe(0)
})

test('keeps the lives, and gives all of them to saves from before them', () => {
  expect(parseGame(serializeGame({ ...game, lives: 0 }))?.lives).toBe(0)
  expect(parseGame(tamper((saved) => delete saved.game.lives))?.lives).toBe(3)
  expect(parseGame(tamper((saved) => (saved.game.lives = -1)))).toBeNull()
})
