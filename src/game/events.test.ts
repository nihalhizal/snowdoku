import { expect, test } from 'vitest'
import { parseBoard } from '../engine/board.ts'
import type { Puzzle } from '../engine/generator.ts'
import { eventsBetween } from './events.ts'
import { type Action, createGame, type GameState, reduce } from './game.ts'

// Row 1 is 5 3 _ _ 7 _ _ _ _, and its solution is 5 3 4 6 7 8 9 1 2.
const PUZZLE: Puzzle = {
  seed: 0,
  difficulty: 'easy',
  puzzle: parseBoard(
    '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
  ),
  solution: parseBoard(
    '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
  ),
}

const start = createGame(PUZZLE)
const play = (game: GameState, ...actions: Action[]) => actions.reduce(reduce, game)
const at = (cell: number): Action => ({ type: 'select', cell })
const conflict = { kind: 'conflict', digit: 5, cell: 0, unit: 'row' } as const

test('a new game reports only that it started', () => {
  expect(eventsBetween(null, start)).toEqual([
    { type: 'gameStarted', mistakes: new Map(), boxes: 0 },
  ])
  expect(eventsBetween(start, createGame({ ...PUZZLE }))).toMatchObject([{ type: 'gameStarted' }])
})

test('a restored game brings its mistakes along', () => {
  const restored = play(start, { type: 'enter', digit: 5 })

  expect(eventsBetween(null, restored)).toEqual([
    { type: 'gameStarted', mistakes: new Map([[2, conflict]]), boxes: 0 },
  ])
})

test('selection, notes and right digits are not events', () => {
  expect(eventsBetween(start, play(start, at(3)))).toEqual([])
  expect(eventsBetween(start, play(start, { type: 'enter', digit: 4 }))).toEqual([])
})

test('reports mistakes and corrections, also through undo and redo', () => {
  const wrong = play(start, { type: 'enter', digit: 5 })
  const undone = play(wrong, { type: 'undo' })
  const redone = play(undone, { type: 'redo' })
  const mistake = { type: 'mistake', cell: 2, mistake: conflict }
  const corrected = { type: 'corrected', cell: 2 }

  expect(eventsBetween(start, wrong)).toEqual([mistake])
  expect(eventsBetween(wrong, undone)).toEqual([corrected])
  expect(eventsBetween(undone, redone)).toEqual([mistake])
  expect(eventsBetween(wrong, play(wrong, { type: 'enter', digit: 4 }))).toEqual([corrected])
})

test('replacing one mistake with another is a new mistake, not a correction', () => {
  const wrong = play(start, { type: 'enter', digit: 5 })
  const other = play(wrong, { type: 'enter', digit: 1 })

  expect(eventsBetween(wrong, other)).toEqual([
    { type: 'mistake', cell: 2, mistake: { kind: 'wrong', digit: 1 } },
  ])
})

test('reports when a mistake no longer clashes because the other digit left', () => {
  // 4 belongs in cell 2. The 4 in cell 3 is wrong and points at it.
  const both = play(start, { type: 'enter', digit: 4 }, at(3), { type: 'enter', digit: 4 })
  const alone = play(both, at(2), { type: 'erase' })

  const [event] = eventsBetween(both, alone)
  expect(event).toMatchObject({ type: 'mistakeChanged', cell: 3 })
})

/** Fills the cells with their right digits. */
const fill = (game: GameState, cells: number[]) =>
  play(
    game,
    ...cells.flatMap((cell): Action[] => {
      const digit = PUZZLE.solution[cell]
      return digit ? [at(cell), { type: 'enter', digit }] : []
    }),
  )

test('completing and reopening a box reports the new count', () => {
  const almost = fill(start, [2, 10, 11])
  const done = fill(almost, [15, 18])

  // Box 1 is cells 0-2, 9-11 and 18-20.
  expect(eventsBetween(almost, done)).toEqual([{ type: 'boxesChanged', boxes: 1 }])
  expect(eventsBetween(done, play(done, { type: 'undo' }))).toEqual([
    { type: 'boxesChanged', boxes: 0 },
  ])
})

test('completing a line reports its cells', () => {
  const almost = fill(start, [2, 3, 5, 6, 7])

  expect(eventsBetween(almost, fill(almost, [8]))).toEqual([
    { type: 'lineCompleted', cells: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
  ])
})

test('a hint reports where to look, but not its explanation', () => {
  const pointed = play(start, { type: 'hint' })

  expect(eventsBetween(start, pointed)).toMatchObject([{ type: 'hinted' }])
  expect(eventsBetween(pointed, play(pointed, { type: 'hint' }))).toEqual([])
})

test('starting over is a new game, so nothing of the old one has to be cleared up', () => {
  const mistaken = play(start, { type: 'enter', digit: 5 })
  const restarted = play(mistaken, { type: 'restart' })

  expect(eventsBetween(mistaken, restarted)).toEqual([
    { type: 'gameStarted', mistakes: new Map(), boxes: 0 },
  ])
})
