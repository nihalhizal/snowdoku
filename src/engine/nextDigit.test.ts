import { expect, test } from 'vitest'
import { at } from './at.ts'
import { bitOf, countBits } from './bits.ts'
import { type Board, formatBoard, parseBoard } from './board.ts'
import { generatePuzzle } from './generator.ts'
import { nextDigit } from './nextDigit.ts'
import { candidatesOf } from './techniques.ts'

const HARD = [1, 2, 3, 4, 5, 6].map((seed) => generatePuzzle(seed, 'hard'))

/** Every position on the way from the puzzle to its solution, following the hints. */
function* positions({ puzzle, solution }: { puzzle: Board; solution: Board }) {
  let board = puzzle
  while (board.includes(0)) {
    const path = nextDigit(board)
    yield { board, path, solution }
    const placement = path.at(-1)?.placement
    if (!placement) throw new Error(`Stuck at ${formatBoard(board)}`)
    board = board.map((value, cell) => (cell === placement.cell ? placement.digit : value))
  }
}

test('leads through every hard puzzle, one digit at a time', () => {
  let longest = 0
  for (const puzzle of HARD) {
    for (const { path, solution } of positions(puzzle)) {
      longest = Math.max(longest, path.length)
      expect(path.slice(0, -1).every((step) => step.placement === null)).toBe(true)
      const placement = path.at(-1)?.placement
      expect(placement?.digit).toBe(solution[placement?.cell ?? -1])
    }
  }
  expect(longest).toBeGreaterThan(1)
})

test('the steps it keeps are enough on their own, and none can be left out', () => {
  for (const puzzle of HARD) {
    for (const { board, path } of positions(puzzle)) {
      const last = path.at(-1)
      const eliminations = path.slice(0, -1)
      if (!last || eliminations.length === 0) continue

      const holdsWith = (steps: typeof path) => {
        const candidates = [...candidatesOf(board)]
        for (const { cell, digit } of steps.flatMap((step) => step.eliminations)) {
          candidates[cell] = at(candidates, cell) & ~bitOf(digit)
        }
        if (last.technique === 'nakedSingle') {
          return countBits(at(candidates, at(last.cells, 0))) === 1
        }
        const [unit] = last.units
        const [digit] = last.digits
        if (!unit || !digit) throw new Error('A hidden single has a unit and a digit')
        return unit.cells.filter((cell) => at(candidates, cell) & bitOf(digit)).length === 1
      }

      expect(holdsWith(eliminations)).toBe(true)
      expect(holdsWith([])).toBe(false)
    }
  }
})

test('has nothing to say about a finished or an impossible board', () => {
  expect(nextDigit(at(HARD, 0).solution)).toEqual([])
  expect(nextDigit(parseBoard('.'.repeat(81)))).toEqual([])
})

test('skips deductions that the digit does not depend on', () => {
  // From the hard puzzle of seed 1. The solver makes six deductions before it places a digit here.
  const board = parseBoard(
    '9.8.1.34......85...5........198..4.5.....9..6.3...49...9.381.54.43..2.81.8147..93',
  )
  expect(nextDigit(board).map(({ technique, cells }) => [technique, cells])).toEqual([
    ['hiddenPair', [9, 18]],
    ['hiddenSingle', [36]],
  ])
})
