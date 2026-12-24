import { type Board, CELL_COUNT, type CellValue, DIGITS } from './board.ts'
import { type Difficulty, rateDifficulty } from './difficulty.ts'
import { createRng, type Rng, shuffle } from './rng.ts'
import { countSolutions, solve } from './solver.ts'

export interface CarvedPuzzle {
  puzzle: Board
  solution: Board
}

export interface Puzzle extends CarvedPuzzle {
  seed: number
  difficulty: Difficulty
}

/**
 * Clue counts do not define difficulty. They only make it likely that a random
 * puzzle needs the techniques we are looking for.
 */
const MIN_CLUES: Record<Difficulty, number> = { easy: 46, medium: 34, hard: 24 }

const EMPTY: Board = Array.from({ length: CELL_COUNT }, () => 0 as const)

/** Tries random puzzles until one has the difficulty. The same arguments give the same puzzle. */
export function generatePuzzle(seed: number, difficulty: Difficulty): Puzzle {
  const rng = createRng(seed)
  for (;;) {
    const carved = carvePuzzle(rng, MIN_CLUES[difficulty])
    if (rateDifficulty(carved.puzzle) === difficulty) return { seed, difficulty, ...carved }
  }
}

/**
 * Fills a board and removes clues while the solution stays unique. Stops at
 * `minClues`, or earlier when every remaining clue is needed.
 */
export function carvePuzzle(rng: Rng, minClues: number): CarvedPuzzle {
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

  return { puzzle, solution }
}
