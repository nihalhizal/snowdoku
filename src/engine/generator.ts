import { type Board, CELL_COUNT, type CellValue, DIGITS } from './board.ts'
import { createRng, shuffle } from './rng.ts'
import { countSolutions, solve } from './solver.ts'

export interface Puzzle {
  seed: number
  puzzle: Board
  solution: Board
}

interface GeneratorOptions {
  /** Stop removing clues here. Puzzles may keep more when every clue is needed. */
  minClues: number
}

const EMPTY: Board = Array.from({ length: CELL_COUNT }, () => 0 as const)

/** Builds a puzzle with exactly one solution. The same seed and options give the same puzzle. */
export function generatePuzzle(seed: number, { minClues }: GeneratorOptions): Puzzle {
  const rng = createRng(seed)

  const solution = solve(EMPTY, () => shuffle(DIGITS, rng))
  if (!solution) throw new Error('An empty board always has a solution')

  const puzzle: CellValue[] = [...solution]
  const cells = shuffle([...puzzle.keys()], rng)
  let clues = CELL_COUNT

  for (const cell of cells) {
    if (clues <= minClues) break
    const clue = puzzle[cell] ?? 0
    puzzle[cell] = 0
    if (countSolutions(puzzle) === 1) {
      clues--
    } else {
      puzzle[cell] = clue
    }
  }

  return { seed, puzzle, solution }
}
