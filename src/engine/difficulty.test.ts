import { expect, test } from 'vitest'
import { parseBoard } from './board.ts'
import { difficultyOf, rateDifficulty } from './difficulty.ts'

test('rates a puzzle that needs only singles as easy', () => {
  // Published on Wikipedia, "Sudoku". It has only 30 clues, but singles solve it.
  const puzzle = parseBoard(
    '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
  )

  expect(rateDifficulty(puzzle)).toBe('easy')
})

test('does not rate a puzzle that the known techniques cannot solve', () => {
  expect(rateDifficulty(parseBoard('.'.repeat(81)))).toBeNull()
})

test('the hardest technique decides, wherever it appears', () => {
  expect(difficultyOf(['nakedSingle', 'hiddenSingle'])).toBe('easy')
  expect(difficultyOf(['nakedSingle', 'pointingPair', 'hiddenSingle'])).toBe('medium')
  expect(difficultyOf(['nakedPair', 'nakedSingle'])).toBe('medium')
  expect(difficultyOf(['hiddenPair', 'nakedPair', 'nakedSingle'])).toBe('hard')
  expect(difficultyOf(['nakedSingle', 'xWing', 'nakedSingle'])).toBe('hard')
})
