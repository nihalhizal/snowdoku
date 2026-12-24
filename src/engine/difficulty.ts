import type { Board } from './board.ts'
import { solveWithTechniques } from './humanSolver.ts'
import type { Technique } from './techniques.ts'

export type Difficulty = 'easy' | 'medium' | 'hard'

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard']

const TECHNIQUE_DIFFICULTY: Record<Technique, Difficulty> = {
  nakedSingle: 'easy',
  hiddenSingle: 'easy',
  pointingPair: 'medium',
  nakedPair: 'medium',
  hiddenPair: 'hard',
  xWing: 'hard',
}

/** The difficulty of the hardest technique. */
export function difficultyOf(techniques: readonly Technique[]): Difficulty {
  const levels = new Set(techniques.map((technique) => TECHNIQUE_DIFFICULTY[technique]))
  if (levels.has('hard')) return 'hard'
  return levels.has('medium') ? 'medium' : 'easy'
}

/** Rates by the hardest technique needed, or returns null if the known ones are not enough. */
export function rateDifficulty(board: Board): Difficulty | null {
  const { solved, steps } = solveWithTechniques(board)
  return solved ? difficultyOf(steps.map((step) => step.technique)) : null
}
