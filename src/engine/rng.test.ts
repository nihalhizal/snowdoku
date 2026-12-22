import { expect, test } from 'vitest'
import { createRng, shuffle } from './rng.ts'

test('produces the known mulberry32 sequence for a seed', () => {
  const rng = createRng(2026)

  // Reference values come from the independent implementation in docs/prototype.
  expect([rng(), rng(), rng()].map((value) => value * 2 ** 32)).toEqual([
    1955961175, 1324980858, 2839649622,
  ])
})

test('shuffle keeps every item and leaves the input untouched', () => {
  const items = [1, 2, 3, 4, 5, 6, 7, 8, 9]
  const shuffled = shuffle(items, createRng(7))

  expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  expect(shuffled).not.toEqual(items)
  expect([...shuffled].sort()).toEqual(items)
})
