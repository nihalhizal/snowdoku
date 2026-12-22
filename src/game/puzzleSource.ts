import type { Difficulty } from '../engine/difficulty.ts'
import type { Puzzle } from '../engine/generator.ts'

export interface PuzzleSource {
  take: (difficulty: Difficulty) => Promise<Puzzle>
}

/** Keeps one puzzle per difficulty ready, so that starting a game is usually instant. */
export function createPuzzleSource(
  generate: (difficulty: Difficulty) => Promise<Puzzle>,
): PuzzleSource {
  const ready: Record<Difficulty, Promise<Puzzle>> = {
    easy: generate('easy'),
    medium: generate('medium'),
    hard: generate('hard'),
  }
  return {
    take(difficulty) {
      const puzzle = ready[difficulty]
      ready[difficulty] = generate(difficulty)
      return puzzle
    },
  }
}
