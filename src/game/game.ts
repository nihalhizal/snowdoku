import { at } from '../engine/at.ts'
import { bitOf } from '../engine/bits.ts'
import { type Board, columnOf, type Digit, PEERS, rowOf } from '../engine/board.ts'
import type { Puzzle } from '../engine/generator.ts'
import { completedBoxes, isClue, isSolved, type Mistake, mistakesOf } from './selectors.ts'

/** Something to tell the player, as data. The UI turns it into text. */
export type Notice =
  | Mistake
  | {
      kind:
        | 'welcome'
        | 'newGame'
        | 'clueLocked'
        | 'clearBeforeNotes'
        | 'corrected'
        | 'mistakeErased'
        | 'snowmanWoken'
        | 'boxCompleted'
        | 'solved'
    }

/** What undo and redo restore. */
export interface Snapshot {
  values: Board
  /** One digit bitmask per cell. */
  notes: readonly number[]
}

/** Plain data only, so that it can be saved as JSON. */
export interface GameState extends Snapshot {
  puzzle: Puzzle
  selected: number
  noteMode: boolean
  past: readonly Snapshot[]
  future: readonly Snapshot[]
  notice: Notice | null
}

export type Action =
  | { type: 'select'; cell: number }
  | { type: 'move'; rows: number; columns: number }
  | { type: 'enter'; digit: Digit }
  | { type: 'erase' }
  | { type: 'toggleNoteMode' }
  | { type: 'notify'; notice: Notice }
  | { type: 'undo' }
  | { type: 'redo' }

const HISTORY_LIMIT = 200

export function createGame(puzzle: Puzzle, notice: Notice = { kind: 'newGame' }): GameState {
  return {
    puzzle,
    values: puzzle.puzzle,
    notes: puzzle.puzzle.map(() => 0),
    selected: Math.max(0, puzzle.puzzle.indexOf(0)),
    noteMode: false,
    past: [],
    future: [],
    notice,
  }
}

/** Returns the same object when the action changes nothing. */
export function reduce(game: GameState, action: Action): GameState {
  switch (action.type) {
    case 'select':
      return select(game, action.cell)
    case 'move': {
      const row = (rowOf(game.selected) + action.rows + 9) % 9
      const column = (columnOf(game.selected) + action.columns + 9) % 9
      return select(game, row * 9 + column)
    }
    case 'toggleNoteMode':
      return { ...game, noteMode: !game.noteMode }
    case 'notify':
      return { ...game, notice: action.notice }
    default:
      return isSolved(game) ? game : edit(game, action)
  }
}

const select = (game: GameState, cell: number): GameState =>
  cell === game.selected ? game : { ...game, selected: cell }

type Edit = Extract<Action, { type: 'enter' | 'erase' | 'undo' | 'redo' }>

function edit(game: GameState, action: Edit): GameState {
  switch (action.type) {
    case 'undo': {
      const previous = game.past.at(-1)
      if (!previous) return game
      return restore(game, previous, {
        past: game.past.slice(0, -1),
        future: [snapshotOf(game), ...game.future],
      })
    }
    case 'redo': {
      const [next, ...future] = game.future
      if (!next) return game
      return restore(game, next, { past: [...game.past, snapshotOf(game)], future })
    }
    case 'erase':
    case 'enter': {
      if (isClue(game, game.selected)) return { ...game, notice: { kind: 'clueLocked' } }
      if (action.type === 'erase') return erase(game)
      return game.noteMode ? toggleNote(game, action.digit) : enter(game, action.digit)
    }
  }
}

function enter(game: GameState, digit: Digit): GameState {
  const cell = game.selected
  if (game.values[cell] === digit) return game

  const notes = replace(game.notes, cell, 0)
  if (game.puzzle.solution[cell] === digit) {
    for (const peer of at(PEERS, cell)) notes[peer] = at(notes, peer) & ~bitOf(digit)
  }
  return record(game, { values: replace(game.values, cell, digit), notes })
}

function erase(game: GameState): GameState {
  const cell = game.selected
  if (game.values[cell] === 0 && game.notes[cell] === 0) return game
  return record(game, {
    values: replace(game.values, cell, 0),
    notes: replace(game.notes, cell, 0),
  })
}

function toggleNote(game: GameState, digit: Digit): GameState {
  const cell = game.selected
  if (game.values[cell] !== 0) return { ...game, notice: { kind: 'clearBeforeNotes' } }
  return record(game, {
    values: game.values,
    notes: replace(game.notes, cell, at(game.notes, cell) ^ bitOf(digit)),
  })
}

const record = (game: GameState, next: Snapshot) =>
  restore(game, next, {
    past: [...game.past, snapshotOf(game)].slice(-HISTORY_LIMIT),
    future: [],
  })

function restore(
  game: GameState,
  { values, notes }: Snapshot,
  history: Pick<GameState, 'past' | 'future'>,
): GameState {
  const next = { ...game, values, notes, ...history }
  return { ...next, notice: noticeFor(game, next) }
}

const snapshotOf = ({ values, notes }: GameState): Snapshot => ({ values, notes })

function replace<T>(items: readonly T[], index: number, item: T): T[] {
  const copy = [...items]
  copy[index] = item
  return copy
}

/** Describes the most important difference between two states of the same game. */
function noticeFor(before: GameState, after: GameState): Notice | null {
  if (isSolved(after)) return { kind: 'solved' }

  const old = mistakesOf(before)
  const current = mistakesOf(after)
  for (const [cell, mistake] of current) {
    if (before.values[cell] !== mistake.digit) return mistake
  }
  if (completedBoxes(after) > completedBoxes(before)) return { kind: 'boxCompleted' }
  for (const cell of old.keys()) {
    if (!current.has(cell)) {
      return { kind: after.values[cell] === 0 ? 'mistakeErased' : 'corrected' }
    }
  }
  return null
}
