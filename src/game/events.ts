import type { GameState } from './game.ts'
import { hintedCells } from './hint.ts'
import { completedBoxes, completedLines, type Mistake, mistakesOf } from './selectors.ts'

/** What happened in the game, for listeners that react to moments instead of state. */
export type GameEvent =
  /** A new or restored game. A restored one can already contain mistakes and completed boxes. */
  | { type: 'gameStarted'; mistakes: ReadonlyMap<number, Mistake>; boxes: number }
  | { type: 'mistake'; cell: number; mistake: Mistake }
  /** The digit is the same, but it now clashes with another cell, or with none. */
  | { type: 'mistakeChanged'; cell: number; mistake: Mistake }
  | { type: 'corrected'; cell: number }
  /** How many boxes are complete now. Erasing and undo can lower it. Nine means solved. */
  | { type: 'boxesChanged'; boxes: number }
  | { type: 'lineCompleted'; cells: readonly number[] }
  /** The player asked where to look. */
  | { type: 'hinted'; cells: readonly number[] }

/** Compares two states, so that entering, erasing, undo and redo all report the same events. */
export function eventsBetween(before: GameState | null, after: GameState): GameEvent[] {
  const current = mistakesOf(after)
  if (before?.puzzle !== after.puzzle) {
    return [{ type: 'gameStarted', mistakes: current, boxes: completedBoxes(after) }]
  }

  const events: GameEvent[] = []
  if (after.hint && after.hint !== before.hint && !after.hint.explained) {
    events.push({ type: 'hinted', cells: hintedCells(after.hint) })
  }
  if (before.values === after.values && before.revealsWrong === after.revealsWrong) return events

  const old = mistakesOf(before)
  for (const cell of old.keys()) {
    if (!current.has(cell)) events.push({ type: 'corrected', cell })
  }
  for (const [cell, mistake] of current) {
    const previous = old.get(cell)
    if (previous?.digit !== mistake.digit) events.push({ type: 'mistake', cell, mistake })
    else if (clashOf(previous) !== clashOf(mistake)) {
      events.push({ type: 'mistakeChanged', cell, mistake })
    }
  }

  const boxes = completedBoxes(after)
  if (boxes !== completedBoxes(before)) events.push({ type: 'boxesChanged', boxes })
  const lines = completedLines(before)
  for (const line of completedLines(after)) {
    if (!lines.includes(line)) events.push({ type: 'lineCompleted', cells: line.cells })
  }
  return events
}

const clashOf = (mistake: Mistake) => (mistake.kind === 'conflict' ? mistake.cell : null)
