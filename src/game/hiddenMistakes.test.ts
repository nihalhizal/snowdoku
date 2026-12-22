import { expect, test } from 'vitest'
import { type Digit, parseBoard } from '../engine/board.ts'
import type { Puzzle } from '../engine/generator.ts'
import { eventsBetween } from './events.ts'
import { type Action, createGame, type GameState, reduce } from './game.ts'
import { completedBoxes, isSolved, mistakesOf, notesAt, remainingOf } from './selectors.ts'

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
const start = createGame(PUZZLE, { revealsWrong: false })
const play = (game: GameState, ...actions: Action[]) => actions.reduce(reduce, game)
const put = (cell: number, digit: Digit): Action[] => [
  { type: 'select', cell },
  { type: 'enter', digit },
]
const note = (cell: number, digit: Digit): Action[] => [
  { type: 'toggleNoteMode' },
  ...put(cell, digit),
  { type: 'toggleNoteMode' },
]

test('a wrong digit looks exactly like a right one', () => {
  // Cell 2 holds 4. A 1 is wrong there, but clashes with nothing.
  const noted = (digit: Digit) => play(start, ...note(3, digit))
  const right = play(noted(4), ...put(2, 4))
  const wrong = play(noted(1), ...put(2, 1))

  expect(mistakesOf(wrong).size).toBe(0)
  expect(wrong.notice).toEqual(right.notice)
  expect(eventsBetween(noted(1), wrong)).toEqual([])
  expect(notesAt(wrong, 3)).toEqual(notesAt(right, 3))
  expect(remainingOf(start, 1) - remainingOf(wrong, 1)).toBe(1)
  expect(remainingOf(start, 4) - remainingOf(right, 4)).toBe(1)
})

test('a filled box counts, right or wrong, until something in it clashes', () => {
  // Box 1 with 2 and 4 swapped between cells 2 and 11: no clash with the clues.
  const filled = play(start, ...put(2, 2), ...put(10, 7), ...put(11, 4), ...put(18, 1))
  expect(completedBoxes(filled)).toBe(1)
  expect(isSolved(filled)).toBe(false)

  // The right 2 in cell 8 clashes with the wrong one.
  const clashing = play(filled, ...put(8, 2))
  expect(completedBoxes(clashing)).toBe(0)
  expect([...mistakesOf(clashing).keys()]).toEqual([2])
  expect(clashing.notice).toMatchObject({ kind: 'conflict', cell: 8 })

  const erased = play(clashing, { type: 'erase' })
  expect(erased.notice).toEqual({ kind: 'boxCompleted', boxes: 1 })
})

test('a clash that ends without a correction is not called a correction', () => {
  const clashing = play(start, ...put(2, 1), ...put(7, 1))
  expect([...mistakesOf(clashing).keys()]).toEqual([2])
  expect(play(clashing, { type: 'erase' }).notice).toEqual({ kind: 'clashGone' })
})

test('only a hint tells that something is wrong, and only the box', () => {
  const hinted = play(start, ...put(2, 1), { type: 'hint' })
  expect(hinted).toMatchObject({ hint: null, notice: { kind: 'hiddenMistake', box: 0 } })
})

test('changing the setting covers or uncovers what is already on the board', () => {
  const hidden = play(start, ...put(2, 1))
  const shown = play(hidden, { type: 'revealWrong', value: true })
  const mistake = { kind: 'wrong', digit: 1 }

  expect(eventsBetween(hidden, shown)).toEqual([{ type: 'mistake', cell: 2, mistake }])
  expect(eventsBetween(shown, hidden)).toEqual([{ type: 'corrected', cell: 2 }])
})
