import { expect, test, vi } from 'vitest'
import type { Difficulty } from '../engine/difficulty.ts'
import { generatePuzzle, type Puzzle } from '../engine/generator.ts'
import { dateKey } from './daily.ts'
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

test('the daily puzzle depends only on the date', async () => {
  const source = createPuzzleSource((difficulty, seed) => Promise.resolve(puzzle(seed, difficulty)))

  const today = await source.takeDaily('2026-12-22')
  expect(today).toMatchObject({ seed: 20261222, difficulty: 'medium' })
  expect(await source.takeDaily('2026-12-22')).toEqual(today)
  expect((await source.takeDaily('2026-12-23')).seed).not.toBe(today.seed)
})

test("a day is the player's own calendar day", () => {
  expect(dateKey(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05')
  expect(dateKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
})
