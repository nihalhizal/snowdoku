export type Digit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

/** 0 marks an empty cell. */
export type CellValue = 0 | Digit

/** 81 values in row-major order. */
export type Board = readonly CellValue[]

export const DIGITS: readonly Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9]
export const CELL_COUNT = 81

export const rowOf = (cell: number) => Math.floor(cell / 9)
export const columnOf = (cell: number) => cell % 9
export const boxOf = (cell: number) =>
  Math.floor(rowOf(cell) / 3) * 3 + Math.floor(columnOf(cell) / 3)

export interface Unit {
  kind: 'box' | 'row' | 'column'
  index: number
  cells: readonly number[]
}

const ALL_CELLS = Array.from({ length: CELL_COUNT }, (_, cell) => cell)

const unitsOf = (kind: Unit['kind'], indexOf: (cell: number) => number): Unit[] =>
  DIGITS.map((_, index) => ({
    kind,
    index,
    cells: ALL_CELLS.filter((cell) => indexOf(cell) === index),
  }))

/** Boxes come first because they are the easiest to scan by eye. */
export const UNITS: readonly Unit[] = [
  ...unitsOf('box', boxOf),
  ...unitsOf('row', rowOf),
  ...unitsOf('column', columnOf),
]

/** For each cell, the other cells that share a row, column or box with it. */
export const PEERS: readonly (readonly number[])[] = ALL_CELLS.map((cell) =>
  ALL_CELLS.filter(
    (other) =>
      other !== cell &&
      (rowOf(other) === rowOf(cell) ||
        columnOf(other) === columnOf(cell) ||
        boxOf(other) === boxOf(cell)),
  ),
)

/** Parses 81 characters: digits, with `.` or `0` for empty cells. */
export function parseBoard(text: string): Board {
  if (!/^[0-9.]{81}$/.test(text)) {
    throw new SyntaxError('A board must be exactly 81 characters: 0-9 or "."')
  }
  return Array.from(text, (char) => (char === '.' ? 0 : Number(char)) as CellValue)
}

/** The inverse of `parseBoard`, with `.` for empty cells. */
export function formatBoard(board: Board): string {
  return board.map((value) => (value === 0 ? '.' : String(value))).join('')
}
