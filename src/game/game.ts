import { at } from '../engine/at.ts'
import { bitOf } from '../engine/bits.ts'
import { type Board, boxOf, columnOf, type Digit, PEERS, rowOf } from '../engine/board.ts'
import type { Puzzle } from '../engine/generator.ts'
import { currentStep, type Hint, nextHint } from './hint.ts'
import {
  completedBoxes,
  hiddenMistake,
  isClue,
  isOver,
  isSolved,
  type Mistake,
  mistakesOf,
} from './selectors.ts'

/** Something to tell the player, as data. The UI turns it into text. */
export type Notice =
  | Mistake
  /** `boxes` is the number of boxes completed so far. */
  | { kind: 'boxCompleted'; boxes: number }
  | { kind: 'hint'; hint: Hint }
  | { kind: 'hiddenMistake'; box: number }
  | {
      kind:
        | 'welcome'
        | 'newGame'
        | 'dailyReady'
        | 'clueLocked'
        | 'clearBeforeNotes'
        | 'corrected'
        | 'mistakeErased'
        | 'clashGone'
        | 'snowmanWoken'
        | 'mistakesFirst'
        | 'noHint'
        | 'unclearWriting'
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
  /** Follows a setting: whether wrong digits that clash with nothing are shown as mistakes. */
  revealsWrong: boolean
  /** The date of the daily puzzle, such as 2026-12-22, or null for any other game. */
  daily: string | null
  /** How long the player has been playing, in whole seconds. */
  seconds: number
  /** Wrong entries the player can still make. The game is lost at zero. */
  lives: number
  past: readonly Snapshot[]
  future: readonly Snapshot[]
  notice: Notice | null
  hint: Hint | null
}

export type Action =
  | { type: 'select'; cell: number }
  | { type: 'move'; rows: number; columns: number }
  | { type: 'enter'; digit: Digit }
  | { type: 'erase' }
  | { type: 'toggleNoteMode' }
  | { type: 'notify'; notice: Notice }
  | { type: 'revealWrong'; value: boolean }
  | { type: 'hint' }
  | { type: 'undo' }
  | { type: 'redo' }
  /** One more second of play. */
  | { type: 'tick' }
  /** The same puzzle from the beginning. */
  | { type: 'restart' }

const HISTORY_LIMIT = 200
export const LIVES = 3

interface GameOptions {
  notice?: Notice
  revealsWrong?: boolean
  daily?: string | null
}

export function createGame(
  puzzle: Puzzle,
  { notice = { kind: 'newGame' }, revealsWrong = true, daily = null }: GameOptions = {},
): GameState {
  return {
    puzzle,
    values: puzzle.puzzle,
    notes: puzzle.puzzle.map(() => 0),
    selected: Math.max(0, puzzle.puzzle.indexOf(0)),
    noteMode: false,
    revealsWrong,
    daily,
    seconds: 0,
    lives: LIVES,
    past: [],
    future: [],
    notice,
    hint: null,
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
    case 'revealWrong':
      if (action.value === game.revealsWrong) return game
      return {
        ...game,
        revealsWrong: action.value,
        notice: game.notice?.kind === 'wrong' ? null : game.notice,
      }
    case 'tick':
      return isOver(game) ? game : { ...game, seconds: game.seconds + 1 }
    case 'restart':
      return createGame(game.puzzle, { revealsWrong: game.revealsWrong, daily: game.daily })
    default:
      return isOver(game) ? game : edit(game, action)
  }
}

const select = (game: GameState, cell: number): GameState =>
  cell === game.selected ? game : { ...game, selected: cell }

type Edit = Extract<Action, { type: 'enter' | 'erase' | 'hint' | 'undo' | 'redo' }>

function edit(game: GameState, action: Edit): GameState {
  switch (action.type) {
    case 'hint':
      return showHint(game)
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

function showHint(game: GameState): GameState {
  const [mistaken] = mistakesOf(game).keys()
  if (mistaken !== undefined) {
    return { ...game, selected: mistaken, notice: { kind: 'mistakesFirst' } }
  }
  // Reasoning from a wrong digit leads nowhere. Asking for a hint is asking to be told.
  const hidden = hiddenMistake(game)
  if (hidden !== undefined) {
    return { ...game, notice: { kind: 'hiddenMistake', box: boxOf(hidden) } }
  }
  const hint = nextHint(game.hint, game.values)
  if (!hint) return { ...game, notice: { kind: 'noHint' } }

  const { placement } = currentStep(hint)
  return {
    ...game,
    hint,
    selected: hint.explained && placement ? placement.cell : game.selected,
    notice: { kind: 'hint', hint },
  }
}

function enter(game: GameState, digit: Digit): GameState {
  const cell = game.selected
  if (game.values[cell] === digit) return game

  const values = replace(game.values, cell, digit)
  const notes = replace(game.notes, cell, 0)
  // A wrong digit that is not shown as one keeps its life, because losing one would tell.
  if (mistakesOf({ ...game, values }).has(cell)) {
    return { ...record(game, { values, notes }), lives: game.lives - 1 }
  }
  for (const peer of at(PEERS, cell)) notes[peer] = at(notes, peer) & ~bitOf(digit)
  return record(game, { values, notes })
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
  // Notes are part of following a hint, so only a changed digit ends it.
  const hint = values === game.values ? game.hint : null
  const next = { ...game, values, notes, hint, ...history }
  return { ...next, notice: noticeFor(game, next) ?? (hint && game.notice) }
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
    if (old.get(cell)?.digit !== mistake.digit) return mistake
  }
  const boxes = completedBoxes(after)
  if (boxes > completedBoxes(before)) return { kind: 'boxCompleted', boxes }
  for (const cell of old.keys()) {
    if (!current.has(cell)) {
      if (after.values[cell] === before.values[cell]) return { kind: 'clashGone' }
      return { kind: after.values[cell] === 0 ? 'mistakeErased' : 'corrected' }
    }
  }
  return null
}
