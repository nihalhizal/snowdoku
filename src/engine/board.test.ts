import { expect, test } from 'vitest'
import { boxOf, columnOf, formatBoard, parseBoard, rowOf } from './board.ts'

const PUZZLE = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79'

test('parses and formats a board', () => {
  const board = parseBoard(PUZZLE)

  expect(board).toHaveLength(81)
  expect(board.slice(0, 5)).toEqual([5, 3, 0, 0, 7])
  expect(formatBoard(board)).toBe(PUZZLE)
})

test('accepts 0 as an empty cell', () => {
  expect(formatBoard(parseBoard(PUZZLE.replaceAll('.', '0')))).toBe(PUZZLE)
})

test.each([
  ['too short', '123'],
  ['too long', PUZZLE + '1'],
  ['an unknown character', PUZZLE.replace('5', 'x')],
])('rejects text that is %s', (_, text) => {
  expect(() => parseBoard(text)).toThrow(SyntaxError)
})

test.each([
  [0, 0, 0, 0],
  [8, 0, 8, 2],
  [40, 4, 4, 4],
  [60, 6, 6, 8],
  [80, 8, 8, 8],
])('locates cell %i at row %i, column %i, box %i', (cell, row, column, box) => {
  expect([rowOf(cell), columnOf(cell), boxOf(cell)]).toEqual([row, column, box])
})
