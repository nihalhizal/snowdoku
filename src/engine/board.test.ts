import { expect, test } from 'vitest'
import { boxOf, columnOf, formatBoard, parseBoard, PEERS, rowOf, UNITS } from './board.ts'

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

test('has 27 units, and every cell has 20 peers', () => {
  expect(UNITS).toHaveLength(27)
  expect(UNITS.every((unit) => new Set(unit.cells).size === 9)).toBe(true)
  expect(UNITS.find((unit) => unit.kind === 'box' && unit.index === 4)?.cells).toEqual([
    30, 31, 32, 39, 40, 41, 48, 49, 50,
  ])
  expect(PEERS.map((peers) => peers.length)).toEqual(Array.from({ length: 81 }, () => 20))
  expect(PEERS[0]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 18, 19, 20, 27, 36, 45, 54, 63, 72])
})
