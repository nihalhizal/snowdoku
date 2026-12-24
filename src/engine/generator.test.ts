import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { type Board, boxOf, columnOf, DIGITS, formatBoard, rowOf } from './board.ts'
import type { Difficulty } from './difficulty.ts'
import { carvePuzzle, generatePuzzle } from './generator.ts'
import { createRng } from './rng.ts'
import { countSolutions, solve } from './solver.ts'
import { candidatesOf, findStep } from './techniques.ts'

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

describe('carvePuzzle', () => {
  // The brute-force check is slow by design, so allow for slow CI machines.
  test('every puzzle has exactly one solution: the one it returns', async () => {
    await fc.assert(
      fc.property(seeds, clueTargets, (seed, minClues) => {
        const { puzzle, solution } = carvePuzzle(createRng(seed), minClues)

        expect(bruteForce(puzzle)).toEqual([formatBoard(solution)])
      }),
    )
  }, 30_000)

  test('the same seed gives the same puzzle', async () => {
    await fc.assert(
      fc.property(seeds, clueTargets, (seed, minClues) => {
        expect(carvePuzzle(createRng(seed), minClues)).toEqual(
          carvePuzzle(createRng(seed), minClues),
        )
      }),
    )
  })

  test('different seeds give different puzzles', () => {
    const puzzles = Array.from({ length: 50 }, (_, seed) =>
      formatBoard(carvePuzzle(createRng(seed), 36).puzzle),
    )

    expect(new Set(puzzles).size).toBe(50)
  })

  test('never goes below the requested number of clues', async () => {
    await fc.assert(
      fc.property(seeds, clueTargets, (seed, minClues) => {
        expect(clueCount(carvePuzzle(createRng(seed), minClues).puzzle)).toBeGreaterThanOrEqual(
          minClues,
        )
      }),
    )
  })

  test('without a clue target, every remaining clue is necessary', () => {
    const { puzzle } = carvePuzzle(createRng(1), 0)

    expect(countSolutions(puzzle)).toBe(1)
    for (const [cell, value] of puzzle.entries()) {
      if (value === 0) continue
      const withoutClue = puzzle.map((other, i) => (i === cell ? 0 : other))
      expect(countSolutions(withoutClue)).toBe(2)
    }
  })
})

describe('generatePuzzle', () => {
  /** Plays only naked and hidden singles. */
  function solvableWithSingles(board: Board): boolean {
    const cells = [...board]
    for (;;) {
      const placement = findStep(candidatesOf(cells))?.placement
      if (!placement) return !cells.includes(0)
      cells[placement.cell] = placement.digit
    }
  }

  test.each<[Difficulty, boolean]>([
    ['easy', true],
    ['medium', false],
    ['hard', false],
  ])(
    '%s puzzles have one solution; solvable with singles alone: %s',
    async (difficulty, singlesSuffice) => {
      await fc.assert(
        fc.property(seeds, (seed) => {
          const { puzzle, solution } = generatePuzzle(seed, difficulty)

          expect(solve(puzzle)).toEqual(solution)
          expect(countSolutions(puzzle)).toBe(1)
          expect(solvableWithSingles(puzzle)).toBe(singlesSuffice)
        }),
        // Hard puzzles take many attempts. Every run draws new seeds, so coverage still grows.
        { numRuns: difficulty === 'hard' ? 5 : 25 },
      )
    },
    30_000,
  )

  test('medium starts with fewer given digits than easy and more than hard', () => {
    const [easy = 0, medium = 0, hard = 0] = (['easy', 'medium', 'hard'] as const).map(
      (difficulty) => clueCount(generatePuzzle(2026, difficulty).puzzle),
    )

    expect(easy - medium).toBeGreaterThanOrEqual(8)
    expect(medium - hard).toBeGreaterThanOrEqual(8)
  })

  // If this test fails, the change gives a different puzzle for the same seed. The seeds in the
  // other tests, and the measurements in the README, count on getting the same one.
  test.each<[Difficulty, string]>([
    ['easy', '.57.9.234....6.518.814...79526....878..2.1.56.7.5....22438.976576..25.41..5..7.23'],
    ['medium', '3.69..8..9..85..2.......6....9..523.1.2....5.5.36..917.9.53.7.223.1.7....6.2.4...'],
    ['hard', '..7....5.3....1..66.94.8.....5...2..4.8..3.1.....92.6.........3......12.7..2.98..'],
  ])('seed 2026 always gives the same %s puzzle', (difficulty, expected) => {
    expect(formatBoard(generatePuzzle(2026, difficulty).puzzle)).toBe(expected)
  })
})
