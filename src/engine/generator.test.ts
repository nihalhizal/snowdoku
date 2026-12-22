import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { type Board, boxOf, columnOf, DIGITS, formatBoard, rowOf } from './board.ts'
import { generatePuzzle } from './generator.ts'
import { countSolutions } from './solver.ts'

const clueCount = (board: Board) => board.filter((value) => value !== 0).length

/**
 * Deliberately naive and written without solver.ts, so that a bug in the real
 * solver cannot hide itself. Collects at most two solutions.
 */
function bruteForce(board: Board): string[] {
  const cells = [...board]
  const solutions: string[] = []
  const conflicts = (cell: number, value: number) =>
    cells.some(
      (other, i) =>
        i !== cell &&
        other === value &&
        (rowOf(i) === rowOf(cell) || columnOf(i) === columnOf(cell) || boxOf(i) === boxOf(cell)),
    )
  const visit = (from: number) => {
    const cell = cells.indexOf(0, from)
    if (cell === -1) {
      solutions.push(formatBoard(cells))
      return
    }
    for (const digit of DIGITS) {
      if (solutions.length === 2) break
      if (conflicts(cell, digit)) continue
      cells[cell] = digit
      visit(cell + 1)
    }
    cells[cell] = 0
  }
  visit(0)
  return solutions
}

const seeds = fc.integer()
const clueTargets = fc.integer({ min: 28, max: 60 })

describe('generatePuzzle', () => {
  // The brute-force check is slow by design, so allow for slow CI machines.
  test('every puzzle has exactly one solution: the one it returns', async () => {
    await fc.assert(
      fc.property(seeds, clueTargets, (seed, minClues) => {
        const { puzzle, solution } = generatePuzzle(seed, { minClues })

        expect(bruteForce(puzzle)).toEqual([formatBoard(solution)])
      }),
    )
  }, 30_000)

  test('the same seed gives the same puzzle', async () => {
    await fc.assert(
      fc.property(seeds, clueTargets, (seed, minClues) => {
        expect(generatePuzzle(seed, { minClues })).toEqual(generatePuzzle(seed, { minClues }))
      }),
    )
  })

  test('different seeds give different puzzles', () => {
    const puzzles = Array.from({ length: 50 }, (_, seed) =>
      formatBoard(generatePuzzle(seed, { minClues: 36 }).puzzle),
    )

    expect(new Set(puzzles).size).toBe(50)
  })

  test('never goes below the requested number of clues', async () => {
    await fc.assert(
      fc.property(seeds, clueTargets, (seed, minClues) => {
        expect(clueCount(generatePuzzle(seed, { minClues }).puzzle)).toBeGreaterThanOrEqual(
          minClues,
        )
      }),
    )
  })

  test('without a clue target, every remaining clue is necessary', () => {
    const { puzzle } = generatePuzzle(1, { minClues: 0 })

    expect(countSolutions(puzzle)).toBe(1)
    for (const [cell, value] of puzzle.entries()) {
      if (value === 0) continue
      const withoutClue = puzzle.map((other, i) => (i === cell ? 0 : other))
      expect(countSolutions(withoutClue)).toBe(2)
    }
  })
})
