import { at } from './at.ts'
import { bitOf, countBits, digitsIn } from './bits.ts'
import { type Board, type Digit, DIGITS, PEERS, type Unit, UNITS } from './board.ts'

/** One digit bitmask per cell. Filled cells have no candidates. */
export type Candidates = readonly number[]

export interface CellDigit {
  cell: number
  digit: Digit
}

export type Technique =
  'nakedSingle' | 'hiddenSingle' | 'pointingPair' | 'nakedPair' | 'hiddenPair' | 'xWing'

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
const BOXES = UNITS.filter((unit) => unit.kind === 'box')
const ROWS = UNITS.filter((unit) => unit.kind === 'row')
const COLUMNS = UNITS.filter((unit) => unit.kind === 'column')

const FINDERS: readonly Finder[] = [
  findNakedSingle,
  findHiddenSingle,
  findPointingPair,
  findNakedPair,
  findHiddenPair,
  findXWing,
]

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

/** Lists which of `digits` can be ruled out in `cells`. */
const eliminate = (
  candidates: Candidates,
  cells: readonly number[],
  digits: readonly Digit[],
): CellDigit[] =>
  cells.flatMap((cell) =>
    digits.filter((digit) => at(candidates, cell) & bitOf(digit)).map((digit) => ({ cell, digit })),
  )

/** Also covers three cells in a line: the reasoning is the same. */
function findPointingPair(candidates: Candidates): Step | null {
  for (const box of BOXES) {
    for (const digit of DIGITS) {
      const cells = cellsWith(candidates, box.cells, digit)
      if (cells.length < 2 || cells.length > 3) continue

      const line = [...ROWS, ...COLUMNS].find((unit) =>
        cells.every((cell) => unit.cells.includes(cell)),
      )
      if (!line) continue

      const outside = line.cells.filter((cell) => !box.cells.includes(cell))
      const eliminations = eliminate(candidates, outside, [digit])
      if (eliminations.length === 0) continue
      return {
        technique: 'pointingPair',
        digits: [digit],
        units: [box],
        cells,
        placement: null,
        eliminations,
      }
    }
  }
  return null
}

function findNakedPair(candidates: Candidates): Step | null {
  for (const unit of UNITS) {
    const pairs = unit.cells.filter((cell) => countBits(at(candidates, cell)) === 2)
    for (const first of pairs) {
      const mask = at(candidates, first)
      const second = pairs.find((cell) => cell > first && at(candidates, cell) === mask)
      if (second === undefined) continue

      const cells = [first, second]
      const digits = digitsIn(mask)
      const others = unit.cells.filter((cell) => !cells.includes(cell))
      const eliminations = eliminate(candidates, others, digits)
      if (eliminations.length === 0) continue
      return { technique: 'nakedPair', digits, units: [unit], cells, placement: null, eliminations }
    }
  }
  return null
}

function findHiddenPair(candidates: Candidates): Step | null {
  for (const unit of UNITS) {
    const places = DIGITS.map((digit) => ({
      digit,
      cells: cellsWith(candidates, unit.cells, digit),
    })).filter(({ cells }) => cells.length === 2)

    for (const { digit: first, cells } of places) {
      const second = places.find((place) => place.digit > first && sameItems(place.cells, cells))
      if (!second) continue

      const digits = [first, second.digit]
      const others = DIGITS.filter((digit) => !digits.includes(digit))
      const eliminations = eliminate(candidates, cells, others)
      if (eliminations.length === 0) continue
      return {
        technique: 'hiddenPair',
        digits,
        units: [unit],
        cells,
        placement: null,
        eliminations,
      }
    }
  }
  return null
}

function findXWing(candidates: Candidates): Step | null {
  for (const [bases, covers] of [
    [ROWS, COLUMNS],
    [COLUMNS, ROWS],
  ] as const) {
    for (const digit of DIGITS) {
      // Base lines where the digit has exactly two places, with the lines that cross them there.
      const lines = bases.flatMap((base) => {
        const cells = cellsWith(candidates, base.cells, digit)
        if (cells.length !== 2) return []
        const crossing = covers.filter((cover) => cells.some((cell) => cover.cells.includes(cell)))
        return [{ base, cells, crossing }]
      })

      for (const [i, first] of lines.entries()) {
        for (const second of lines.slice(i + 1)) {
          if (!sameItems(first.crossing, second.crossing)) continue

          const cells = [...first.cells, ...second.cells]
          const others = first.crossing
            .flatMap((cover) => cover.cells)
            .filter((cell) => !cells.includes(cell))
            .sort((a, b) => a - b)
          const eliminations = eliminate(candidates, others, [digit])
          if (eliminations.length === 0) continue
          return {
            technique: 'xWing',
            digits: [digit],
            units: [first.base, second.base],
            cells,
            placement: null,
            eliminations,
          }
        }
      }
    }
  }
  return null
}

const sameItems = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((item, i) => item === b[i])
