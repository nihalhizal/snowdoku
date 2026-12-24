import { expect, test, vi } from 'vitest'
import type { Difficulty } from '../engine/difficulty.ts'
import { generatePuzzle, type Puzzle } from '../engine/generator.ts'
import { createPuzzleSource } from './puzzleSource.ts'

const puzzle = (seed: number, difficulty: Difficulty): Puzzle => ({
  ...generatePuzzle(1, 'easy'),
  seed,
  difficulty,
})

test('prepares one puzzle per difficulty up front, and a new one after each take', async () => {
  let seed = 0
  const generate = vi.fn<(difficulty: Difficulty, seed: number) => Promise<Puzzle>>((difficulty) =>
    Promise.resolve(puzzle(++seed, difficulty)),
  )
  const source = createPuzzleSource(generate)

  expect(generate.mock.calls.map(([difficulty]) => difficulty)).toEqual(['easy', 'medium', 'hard'])

  expect(await source.take('medium')).toMatchObject({ seed: 2, difficulty: 'medium' })
  expect(generate).toHaveBeenCalledTimes(4)
  expect(await source.take('medium')).toMatchObject({ seed: 4, difficulty: 'medium' })
})
