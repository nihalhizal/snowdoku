import { describe, expect, test } from 'vitest'
import { type Digit, formatBoard, parseBoard } from '../engine/board.ts'
import type { Puzzle } from '../engine/generator.ts'
import { type Action, createGame, type GameState, reduce } from './game.ts'
import { isSolved, mistakesOf, notesAt, remainingOf } from './selectors.ts'

// Published on Wikipedia, "Sudoku". Row 1 starts 5 3 _ _ 7; its solution is 5 3 4 6 7 8 9 1 2.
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

const play = (game: GameState, ...actions: Action[]) => actions.reduce(reduce, game)
const select = (cell: number): Action => ({ type: 'select', cell })
const enter = (digit: Digit): Action => ({ type: 'enter', digit })
const erase: Action = { type: 'erase' }
const undo: Action = { type: 'undo' }
const redo: Action = { type: 'redo' }
const toggleNotes: Action = { type: 'toggleNoteMode' }

const start = createGame(PUZZLE)

describe('selection', () => {
  test('starts on the first empty cell', () => {
    expect(start.selected).toBe(2)
  })

  test('moves with the arrows and wraps around the edges', () => {
    const at = (cell: number, rows: number, columns: number) =>
      play(start, select(cell), { type: 'move', rows, columns }).selected

    expect(at(40, -1, 0)).toBe(31)
    expect(at(40, 0, 1)).toBe(41)
    expect(at(0, -1, 0)).toBe(72)
    expect(at(8, 0, 1)).toBe(0)
  })

  test('selecting the selected cell changes nothing', () => {
    expect(reduce(start, select(2))).toBe(start)
  })
})

describe('entering digits', () => {
  test('fills and erases the selected cell', () => {
    const filled = play(start, enter(4))

    expect(filled.values[2]).toBe(4)
    expect(play(filled, erase).values[2]).toBe(0)
  })

  test('a clue cannot be changed, and says so', () => {
    const typed = play(start, select(0), enter(1))
    const erased = play(start, select(0), erase)

    expect(typed.values[0]).toBe(5)
    expect(typed.notice).toEqual({ kind: 'clueLocked' })
    expect(erased.values[0]).toBe(5)
    expect(erased.notice).toEqual({ kind: 'clueLocked' })
  })

  test('counts how many of each digit are left to place', () => {
    expect(remainingOf(start, 4)).toBe(7)
    expect(remainingOf(play(start, enter(4)), 4)).toBe(6)
  })
})

describe('mistakes', () => {
  test('a conflict names the digit it clashes with, and where', () => {
    const game = play(start, enter(5))

    expect(mistakesOf(game).get(2)).toEqual({ kind: 'conflict', digit: 5, cell: 0, unit: 'row' })
    expect(game.notice).toEqual({ kind: 'conflict', digit: 5, cell: 0, unit: 'row' })
  })

  test.each<[string, number, Digit, number, string]>([
    ['column', 2, 8, 20, 'column'],
    ['column rather than the box', 10, 3, 1, 'column'],
    ['box', 2, 6, 9, 'box'],
  ])('finds a clash in the %s', (_, cell, digit, clash, unit) => {
    expect(mistakesOf(play(start, select(cell), enter(digit))).get(cell)).toMatchObject({
      cell: clash,
      unit,
    })
  })

  test('a wrong digit without a clash is reported as just wrong', () => {
    const game = play(start, enter(1))

    expect(mistakesOf(game).get(2)).toEqual({ kind: 'wrong', digit: 1 })
    expect(game.notice).toEqual({ kind: 'wrong', digit: 1 })
  })

  test('a right digit is not blamed for clashing with an earlier mistake', () => {
    // 4 belongs in cell 2 but is first entered, wrongly, in cell 3.
    const game = play(start, select(3), enter(4), select(2), enter(4))

    expect([...mistakesOf(game).keys()]).toEqual([3])
  })

  test('says when a mistake is corrected or erased', () => {
    const wrong = play(start, enter(1))

    expect(play(wrong, enter(4)).notice).toEqual({ kind: 'corrected' })
    expect(play(wrong, erase).notice).toEqual({ kind: 'mistakeErased' })
    expect(play(wrong, undo).notice).toEqual({ kind: 'mistakeErased' })
  })

  test('an unrelated entry clears the last message', () => {
    expect(play(start, enter(1), select(3), enter(6)).notice).toBeNull()
  })
})

describe('notes', () => {
  test('toggles notes in note mode', () => {
    const noted = play(start, toggleNotes, enter(1), enter(4))

    expect(notesAt(noted, 2)).toEqual([1, 4])
    expect(noted.values[2]).toBe(0)
    expect(notesAt(play(noted, enter(1)), 2)).toEqual([4])
  })

  test('entering or erasing a digit clears the notes of the cell', () => {
    const noted = play(start, toggleNotes, enter(1), toggleNotes)

    expect(notesAt(play(noted, enter(4)), 2)).toEqual([])
    expect(notesAt(play(noted, erase), 2)).toEqual([])
  })

  test('a right digit removes itself from the notes of its row, column and box only', () => {
    // Cell 3 shares a row with cell 2, cell 47 a column, and cell 50 nothing.
    const noted = play(
      start,
      toggleNotes,
      ...[select(3), enter(4), enter(6), select(47), enter(4), select(50), enter(4)],
      toggleNotes,
    )
    const game = play(noted, select(2), enter(4))

    expect([3, 47, 50].map((cell) => notesAt(game, cell))).toEqual([[6], [], [4]])
  })

  test('a filled cell must be cleared before taking notes', () => {
    const game = play(start, enter(4), toggleNotes, enter(1))

    expect(game.values[2]).toBe(4)
    expect(game.notice).toEqual({ kind: 'clearBeforeNotes' })
  })
})

describe('undo and redo', () => {
  test('step through digits and notes', () => {
    const game = play(start, toggleNotes, enter(1), toggleNotes, enter(4))
    const undone = play(game, undo)

    expect(undone.values[2]).toBe(0)
    expect(notesAt(undone, 2)).toEqual([1])
    expect(notesAt(play(undone, undo), 2)).toEqual([])
    expect(play(undone, redo).values[2]).toBe(4)
  })

  test('do nothing at either end of the history', () => {
    expect(reduce(start, undo)).toBe(start)
    expect(reduce(start, redo)).toBe(start)
  })

  test('a new entry discards what could be redone', () => {
    const game = play(start, enter(4), undo, enter(1))

    expect(reduce(game, redo)).toBe(game)
  })

  test('actions that change nothing are not recorded', () => {
    const game = play(start, erase, enter(4), enter(4), select(0), enter(1))

    expect(formatBoard(play(game, undo).values)).toBe(formatBoard(PUZZLE.puzzle))
  })
})

describe('progress', () => {
  /** Enters the solution everywhere except in the given cells. */
  const fillExcept = (...skipped: number[]) =>
    play(
      start,
      ...PUZZLE.solution.flatMap((digit, cell) =>
        digit === 0 || PUZZLE.puzzle[cell] !== 0 || skipped.includes(cell)
          ? []
          : [select(cell), enter(digit)],
      ),
    )

  test('announces a finished box', () => {
    // Box 1 is missing cells 2, 10, 11 and 18.
    const game = play(start, enter(4), select(10), enter(7), select(11), enter(2), select(18))

    expect(game.notice).toBeNull()
    expect(play(game, enter(1)).notice).toEqual({ kind: 'boxCompleted', boxes: 1 })
  })

  test('the last right digit solves the puzzle and locks the board', () => {
    const almost = fillExcept(2)
    const solved = play(almost, select(2), enter(4))

    expect(isSolved(almost)).toBe(false)
    expect(isSolved(solved)).toBe(true)
    expect(solved.notice).toEqual({ kind: 'solved' })
    for (const action of [enter(1), erase, undo]) expect(reduce(solved, action)).toBe(solved)
  })

  test('a full board with a mistake is not solved', () => {
    expect(isSolved(play(fillExcept(2), select(2), enter(1)))).toBe(false)
  })
})

describe('lives', () => {
  test('a wrong digit costs one, and undo does not bring it back', () => {
    const wrong = play(start, enter(5))

    expect(start.lives).toBe(3)
    expect(wrong.lives).toBe(2)
    expect(play(wrong, undo, redo).lives).toBe(2)
    expect(play(wrong, enter(4), select(3), enter(6)).lives).toBe(2)
  })

  test('notes, clues and repeating the same digit cost nothing', () => {
    expect(play(start, toggleNotes, enter(5)).lives).toBe(3)
    expect(play(start, select(0), enter(1)).lives).toBe(3)
    expect(play(start, enter(5), enter(5)).lives).toBe(2)
  })

  test('a wrong digit that is not shown as one costs nothing until it clashes', () => {
    const hiding = createGame(PUZZLE, { revealsWrong: false })

    expect(play(hiding, enter(1)).lives).toBe(3)
    expect(play(hiding, enter(5)).lives).toBe(2)
  })

  test('without lives the board is locked, and only starting over helps', () => {
    const lost = play({ ...start, seconds: 80 }, enter(5), enter(1), enter(3))

    expect(lost.lives).toBe(0)
    for (const action of [
      enter(4),
      erase,
      undo,
      toggleNotes,
      { type: 'hint' },
      { type: 'tick' },
    ] as const) {
      expect(reduce(lost, action)).toBe(lost)
    }
    expect(reduce(lost, { type: 'restart' })).toEqual({ ...start, notice: { kind: 'restarted' } })
  })
})

describe('time', () => {
  const tick: Action = { type: 'tick' }

  test('is counted, survives undo, and starts over with a new game', () => {
    const played = play(start, tick, enter(4), tick, undo)

    expect(played.seconds).toBe(2)
    expect(createGame(PUZZLE).seconds).toBe(0)
  })

  test('stops when the puzzle is solved', () => {
    const solved = { ...start, values: PUZZLE.solution, seconds: 90 }

    expect(reduce(solved, tick)).toBe(solved)
  })
})
