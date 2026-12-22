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
})
