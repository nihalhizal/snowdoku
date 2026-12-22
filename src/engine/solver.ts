import { at } from './at.ts'
import { type Board, boxOf, type CellValue, columnOf, type Digit, DIGITS, rowOf } from './board.ts'

/** The order in which to try digits in a cell. */
type DigitOrder = (cell: number) => readonly Digit[]

const ASCENDING: DigitOrder = () => DIGITS

/** Returns a solution, or null if there is none. `digitOrder` picks among several solutions. */
export function solve(board: Board, digitOrder: DigitOrder = ASCENDING): Board | null {
  let solution: Board | null = null
  search(board, 1, digitOrder, (cells) => {
    solution = [...cells]
  })
  return solution
}

/** Counts solutions, stopping at `limit`. The default is enough to test for uniqueness. */
export function countSolutions(board: Board, limit = 2): number {
  return search(board, limit, ASCENDING)
}

/**
 * Backtracking search that always fills the cell with the fewest candidates.
 * Used digits are tracked per row, column and box as bitmasks (bit n = digit n).
 */
function search(
  board: Board,
  limit: number,
  digitOrder: DigitOrder,
  onSolution?: (cells: readonly CellValue[]) => void,
): number {
  const cells = [...board]
  const rows = new Uint16Array(9)
  const columns = new Uint16Array(9)
  const boxes = new Uint16Array(9)
  const empty: number[] = []
  let found = 0

  const usedAt = (cell: number) =>
    at(rows, rowOf(cell)) | at(columns, columnOf(cell)) | at(boxes, boxOf(cell))

  const toggle = (cell: number, digit: Digit) => {
    const bit = 1 << digit
    rows[rowOf(cell)] = at(rows, rowOf(cell)) ^ bit
    columns[columnOf(cell)] = at(columns, columnOf(cell)) ^ bit
    boxes[boxOf(cell)] = at(boxes, boxOf(cell)) ^ bit
  }

  for (const [cell, value] of cells.entries()) {
    if (value === 0) {
      empty.push(cell)
    } else {
      if (usedAt(cell) & (1 << value)) return 0
      toggle(cell, value)
    }
  }

  const fillNext = () => {
    if (empty.length === 0) {
      found++
      onSolution?.(cells)
      return
    }

    let best = 0
    let mostUsed = -1
    for (let i = 0; i < empty.length && mostUsed < 8; i++) {
      const used = countBits(usedAt(at(empty, i)))
      if (used > mostUsed) {
        best = i
        mostUsed = used
      }
    }

    // Swap-remove the chosen cell, and put it back when backtracking.
    const cell = at(empty, best)
    empty[best] = at(empty, empty.length - 1)
    empty.pop()

    const used = usedAt(cell)
    for (const digit of digitOrder(cell)) {
      if (used & (1 << digit)) continue
      cells[cell] = digit
      toggle(cell, digit)
      fillNext()
      toggle(cell, digit)
      if (found >= limit) break
    }

    cells[cell] = 0
    if (best < empty.length) {
      empty.push(at(empty, best))
      empty[best] = cell
    } else {
      empty.push(cell)
    }
  }

  fillNext()
  return found
}

function countBits(mask: number): number {
  let count = 0
  for (let rest = mask; rest !== 0; rest &= rest - 1) count++
  return count
}
