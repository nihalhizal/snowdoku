import type { Difficulty } from '../engine/difficulty.ts'
import type { Puzzle } from '../engine/generator.ts'
import { dailySeed } from './daily.ts'
import { randomSeed } from './randomSeed.ts'

export interface PuzzleSource {
  take: (difficulty: Difficulty) => Promise<Puzzle>
  /** The same date always gives the same puzzle. */
  takeDaily: (date: string) => Promise<Puzzle>
}

/** Keeps one puzzle per difficulty ready, so that starting a game is usually instant. */
export function createPuzzleSource(
  generate: (difficulty: Difficulty, seed: number) => Promise<Puzzle>,
): PuzzleSource {
  const random = (difficulty: Difficulty) => generate(difficulty, randomSeed())
  const ready: Record<Difficulty, Promise<Puzzle>> = {
    easy: random('easy'),
    medium: random('medium'),
    hard: random('hard'),
  }
  return {
    take(difficulty) {
      const puzzle = ready[difficulty]
      ready[difficulty] = random(difficulty)
      return puzzle
    },
    takeDaily: (date) => generate('medium', dailySeed(date)),
  }
}
