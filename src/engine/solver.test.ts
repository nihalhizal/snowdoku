import { describe, expect, test } from 'vitest'
import { formatBoard, parseBoard } from './board.ts'
import { countSolutions, solve } from './solver.ts'

// Puzzle and solution published on Wikipedia, "Sudoku".
const PUZZLE = parseBoard(
  '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
)
const SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179'

const EMPTY = parseBoard('.'.repeat(81))

// Row 1 needs a 9 in its last cell, but column 9 already has one.
const DEAD_END = parseBoard('12345678.' + '........9' + '.'.repeat(63))

const TWO_FIVES_IN_A_ROW = parseBoard('5...5' + '.'.repeat(76))

// Rows 4 and 5 hold 1/3 and 3/1 in columns 6 and 9, so the pair can be swapped.
const SWAPPABLE_PAIR = parseBoard(
  Array.from(SOLUTION, (char, cell) => ([32, 35, 41, 44].includes(cell) ? '.' : char)).join(''),
)

describe('solve', () => {
  test('finds the published solution', () => {
    const solution = solve(PUZZLE)

    expect(solution && formatBoard(solution)).toBe(SOLUTION)
  })

  test.each([
    ['clues conflict', TWO_FIVES_IN_A_ROW],
    ['a cell has no candidates', DEAD_END],
  ])('returns null when %s', (_, board) => {
    expect(solve(board)).toBeNull()
  })
})

describe('countSolutions', () => {
  test('is 1 for a proper puzzle', () => {
    expect(countSolutions(PUZZLE)).toBe(1)
  })

  test('is exact when it stays below the limit', () => {
    expect(countSolutions(SWAPPABLE_PAIR, 10)).toBe(2)
  })

  test('stops at the limit', () => {
    expect(countSolutions(EMPTY, 5)).toBe(5)
  })

  test('is 0 when clues conflict, even on a full board', () => {
    const wrong = parseBoard('4' + SOLUTION.slice(1))

    expect(countSolutions(TWO_FIVES_IN_A_ROW)).toBe(0)
    expect(countSolutions(wrong)).toBe(0)
  })
})
