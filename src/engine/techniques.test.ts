import { describe, expect, test } from 'vitest'
import { type Digit, DIGITS, parseBoard } from './board.ts'
import { candidatesOf, findStep, type Step } from './techniques.ts'

const board = (rows: string[]) => parseBoard(rows.join('').padEnd(81, '.'))

/** A grid where every digit is possible everywhere, except in the given cells. */
function candidates(overrides: Record<number, readonly Digit[]>) {
  return Array.from({ length: 81 }, (_, cell) =>
    (overrides[cell] ?? DIGITS).reduce((mask, digit) => mask | (1 << digit), 0),
  )
}

const without = (...digits: Digit[]) => DIGITS.filter((digit) => !digits.includes(digit))

/** Shows a step the way a player would check it, e.g. `r1c4≠1`. */
function describeStep(step: Step | null) {
  if (!step) return null
  const name = (cell: number) => `r${String(Math.floor(cell / 9) + 1)}c${String((cell % 9) + 1)}`
  return {
    technique: step.technique,
    digits: step.digits,
    units: step.units.map((unit) => `${unit.kind} ${String(unit.index + 1)}`),
    cells: step.cells.map(name),
    placement: step.placement && `${name(step.placement.cell)}=${String(step.placement.digit)}`,
    eliminations: step.eliminations.map(({ cell, digit }) => `${name(cell)}≠${String(digit)}`),
  }
}

describe('findStep', () => {
  test('returns null when no known technique applies', () => {
    expect(findStep(candidates({}))).toBeNull()
  })

  test('naked single: only one digit fits the cell', () => {
    const grid = candidatesOf(
      board(
        ['.12345...', '', '', '6........', '7........', '8........'].map((r) => r.padEnd(9, '.')),
      ),
    )

    expect(describeStep(findStep(grid))).toEqual({
      technique: 'nakedSingle',
      digits: [9],
      units: ['box 1', 'row 1', 'column 1'],
      cells: ['r1c1'],
      placement: 'r1c1=9',
      eliminations: [],
    })
  })

  test('hidden single: the digit fits only one cell of the unit', () => {
    const grid = candidatesOf(
      board([
        '.........',
        '...1.....',
        '......1..',
        '.........',
        '.1.......',
        '.........',
        '.........',
        '..1......',
      ]),
    )

    expect(describeStep(findStep(grid))).toEqual({
      technique: 'hiddenSingle',
      digits: [1],
      units: ['box 1'],
      cells: ['r1c1'],
      placement: 'r1c1=1',
      eliminations: [],
    })
  })

  test('pointing pair: a box confines the digit to one line', () => {
    const grid = candidatesOf(board(['..8......', '234......', '567......']))

    expect(describeStep(findStep(grid))).toEqual({
      technique: 'pointingPair',
      digits: [1],
      units: ['box 1'],
      cells: ['r1c1', 'r1c2'],
      placement: null,
      eliminations: ['r1c4≠1', 'r1c5≠1', 'r1c6≠1', 'r1c7≠1', 'r1c8≠1', 'r1c9≠1'],
    })
  })

  test('naked pair: two cells share the same two candidates', () => {
    const grid = candidates({ 0: [1, 2], 8: [1, 2] })

    expect(describeStep(findStep(grid))).toEqual({
      technique: 'nakedPair',
      digits: [1, 2],
      units: ['row 1'],
      cells: ['r1c1', 'r1c9'],
      placement: null,
      eliminations: [2, 3, 4, 5, 6, 7, 8].flatMap((c) => [
        `r1c${String(c)}≠1`,
        `r1c${String(c)}≠2`,
      ]),
    })
  })

  test('hidden pair: two digits fit only the same two cells', () => {
    const others = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((cell) => [cell, without(1, 2)]))

    expect(describeStep(findStep(candidates(others)))).toEqual({
      technique: 'hiddenPair',
      digits: [1, 2],
      units: ['row 1'],
      cells: ['r1c1', 'r1c9'],
      placement: null,
      eliminations: ['r1c1', 'r1c9'].flatMap((cell) =>
        [3, 4, 5, 6, 7, 8, 9].map((digit) => `${cell}≠${String(digit)}`),
      ),
    })
  })

  test('X-wing: a digit fits the same two columns in two rows', () => {
    // In rows 1 and 6, digit 1 fits only columns 1 and 5.
    const rows = [0, 5].flatMap((row) => [1, 2, 3, 5, 6, 7, 8].map((column) => row * 9 + column))
    const grid = candidates(Object.fromEntries(rows.map((cell) => [cell, without(1)])))

    expect(describeStep(findStep(grid))).toEqual({
      technique: 'xWing',
      digits: [1],
      units: ['row 1', 'row 6'],
      cells: ['r1c1', 'r1c5', 'r6c1', 'r6c5'],
      placement: null,
      eliminations: [2, 3, 4, 5, 7, 8, 9].flatMap((r) => [
        `r${String(r)}c1≠1`,
        `r${String(r)}c5≠1`,
      ]),
    })
  })

  test('X-wing works with columns as the base too', () => {
    const cells = [0, 5].flatMap((column) => [1, 2, 3, 5, 6, 7, 8].map((row) => row * 9 + column))
    const step = describeStep(
      findStep(candidates(Object.fromEntries(cells.map((cell) => [cell, without(1)])))),
    )

    expect(step?.technique).toBe('xWing')
    expect(step?.units).toEqual(['column 1', 'column 6'])
    expect(step?.cells).toEqual(['r1c1', 'r5c1', 'r1c6', 'r5c6'])
    expect(step?.eliminations).toHaveLength(14)
  })

  test('prefers the easiest technique available', () => {
    const grid = candidates({ 0: [1, 2], 8: [1, 2], 40: [5] })

    expect(findStep(grid)?.technique).toBe('nakedSingle')
  })
})
