import { columnOf, rowOf } from '../engine/board.ts'

/*
 * Everything around and on the board is placed in one 1000 x 1330 drawing.
 * ui.css positions the board with the same numbers.
 */
export const STAGE_WIDTH = 1000
export const STAGE_HEIGHT = 1330

/** The board's top edge, where snow gathers and the snowman stands. */
export const BOARD_TOP = 274
/** The ground below the board, where the plow drives. */
export const FLOOR = 1294

const CELLS_LEFT = 50
const CELLS_TOP = 292
const CELL_PITCH = 100

export interface Point {
  x: number
  y: number
}

export const cellCenter = (cell: number): Point => ({
  x: CELLS_LEFT + (columnOf(cell) + 0.5) * CELL_PITCH,
  y: CELLS_TOP + (rowOf(cell) + 0.5) * CELL_PITCH,
})
