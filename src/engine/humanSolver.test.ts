import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { formatBoard, parseBoard } from './board.ts'
import { carvePuzzle } from './generator.ts'
import { solveWithTechniques } from './humanSolver.ts'
import { createRng } from './rng.ts'

// Puzzle and solution published on Wikipedia, "Sudoku".
const PUZZLE = parseBoard(
  '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
)
const SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179'

describe('solveWithTechniques', () => {
  test('solves the published puzzle and explains every placement', () => {
    const { board, solved, steps } = solveWithTechniques(PUZZLE)

    expect(solved).toBe(true)
    expect(formatBoard(board)).toBe(SOLUTION)
    expect(steps.filter((step) => step.placement)).toHaveLength(51)
  })

  test('stops where guessing would be needed', () => {
    const { board, solved, steps } = solveWithTechniques(parseBoard('.'.repeat(81)))

    expect({ board: formatBoard(board), solved, steps }).toEqual({
      board: '.'.repeat(81),
      solved: false,
      steps: [],
    })
  })

  test('never places a wrong digit or rules out the right one', async () => {
    await fc.assert(
      fc.property(fc.integer(), (seed) => {
        const { puzzle, solution } = carvePuzzle(createRng(seed), 0)

        for (const { placement, eliminations } of solveWithTechniques(puzzle).steps) {
          if (placement) expect(solution[placement.cell]).toBe(placement.digit)
          for (const { cell, digit } of eliminations) expect(solution[cell]).not.toBe(digit)
        }
      }),
    )
  }, 30_000)
})
