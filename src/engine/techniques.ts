import { at } from './at.ts'
import { bitOf, countBits, digitsIn } from './bits.ts'
import { type Board, type Digit, DIGITS, PEERS, type Unit, UNITS } from './board.ts'

/** One digit bitmask per cell. Filled cells have no candidates. */
export type Candidates = readonly number[]

export interface CellDigit {
  cell: number
  digit: Digit
}

export type Technique = 'nakedSingle' | 'hiddenSingle'

/** One deduction, described as data so that the UI can explain it in any language. */
export interface Step {
  technique: Technique
  /** The digits the deduction is about. */
  digits: readonly Digit[]
  /** Where the player should look. */
  units: readonly Unit[]
  /** The cells that form the pattern. */
  cells: readonly number[]
  /** The digit this step proves, if any. */
  placement: CellDigit | null
  /** The candidates this step rules out. */
  eliminations: readonly CellDigit[]
}

type Finder = (candidates: Candidates) => Step | null

/** Ordered from easiest to hardest. */
const FINDERS: readonly Finder[] = [findNakedSingle, findHiddenSingle]

const ALL_DIGITS = DIGITS.reduce((mask, digit) => mask | bitOf(digit), 0)

export function candidatesOf(board: Board): Candidates {
  return board.map((value, cell) =>
    value === 0
      ? at(PEERS, cell).reduce((mask, peer) => mask & ~(1 << at(board, peer)), ALL_DIGITS)
      : 0,
  )
}

/** Finds the easiest deduction available, or null if no known technique applies. */
export function findStep(candidates: Candidates): Step | null {
  for (const find of FINDERS) {
    const step = find(candidates)
    if (step) return step
  }
  return null
}

const cellsWith = (candidates: Candidates, cells: readonly number[], digit: Digit) =>
  cells.filter((cell) => at(candidates, cell) & bitOf(digit))

function findNakedSingle(candidates: Candidates): Step | null {
  const cell = candidates.findIndex((mask) => countBits(mask) === 1)
  if (cell === -1) return null
  const digits = digitsIn(at(candidates, cell))
  return {
    technique: 'nakedSingle',
    digits,
    units: UNITS.filter((unit) => unit.cells.includes(cell)),
    cells: [cell],
    placement: { cell, digit: at(digits, 0) },
    eliminations: [],
  }
}

function findHiddenSingle(candidates: Candidates): Step | null {
  for (const unit of UNITS) {
    for (const digit of DIGITS) {
      const cells = cellsWith(candidates, unit.cells, digit)
      if (cells.length !== 1) continue
      return {
        technique: 'hiddenSingle',
        digits: [digit],
        units: [unit],
        cells,
        placement: { cell: at(cells, 0), digit },
        eliminations: [],
      }
    }
  }
  return null
}
