import { at } from '../engine/at.ts'
import { digitsIn } from '../engine/bits.ts'
import {
  type Board,
  boxOf,
  columnOf,
  type Digit,
  PEERS,
  rowOf,
  type Unit,
  UNITS,
} from '../engine/board.ts'
import type { GameState } from './game.ts'

export type Mistake =
  | { kind: 'conflict'; digit: Digit; cell: number; unit: Unit['kind'] }
  | { kind: 'wrong'; digit: Digit }

type Mistakes = ReadonlyMap<number, Mistake>

const BOXES = UNITS.filter((unit) => unit.kind === 'box')
const LINES = UNITS.filter((unit) => unit.kind !== 'box')

export const isClue = (game: GameState, cell: number) => game.puzzle.puzzle[cell] !== 0

const isRight = (game: GameState, cell: number) => game.values[cell] === game.puzzle.solution[cell]

export const isSolved = (game: GameState) => game.values.every((_, cell) => isRight(game, cell))

const isComplete = (game: GameState, unit: Unit) => unit.cells.every((cell) => isRight(game, cell))

export const completedBoxes = (game: GameState) =>
  BOXES.filter((box) => isComplete(game, box)).length

export const completedLines = (game: GameState) => LINES.filter((line) => isComplete(game, line))

export const notesAt = (game: GameState, cell: number) => digitsIn(at(game.notes, cell))

/** How many of `digit` are still to be placed. Digits in the wrong cell do not count. */
export const remainingOf = (game: GameState, digit: Digit) =>
  game.puzzle.solution.filter((value, cell) => value === digit && game.values[cell] !== digit)
    .length

/** Every cell asks for this on every change, so it is computed once per board. */
const cache = new WeakMap<Board, Mistakes>()

export function mistakesOf(game: GameState): Mistakes {
  const cached = cache.get(game.values)
  if (cached) return cached

  const mistakes = new Map<number, Mistake>()
  for (const [cell, digit] of game.values.entries()) {
    if (digit === 0 || isRight(game, cell)) continue
    const same = at(PEERS, cell).filter((peer) => game.values[peer] === digit)
    // Point at a right digit when there is one: that is the one to trust.
    const clash = same.find((peer) => isRight(game, peer)) ?? same[0]
    mistakes.set(
      cell,
      clash === undefined
        ? { kind: 'wrong', digit }
        : { kind: 'conflict', digit, cell: clash, unit: sharedUnit(cell, clash) },
    )
  }
  cache.set(game.values, mistakes)
  return mistakes
}

function sharedUnit(a: number, b: number): Unit['kind'] {
  if (rowOf(a) === rowOf(b)) return 'row'
  if (columnOf(a) === columnOf(b)) return 'column'
  if (boxOf(a) === boxOf(b)) return 'box'
  throw new Error('The cells do not share a unit')
}
