import type { GameState } from './game.ts'
import { type Mistake, mistakesOf } from './selectors.ts'

/** What happened in the game, for listeners that react to moments instead of state. */
export type GameEvent =
  /** A new or restored game. A restored one can already contain mistakes. */
  | { type: 'gameStarted'; mistakes: ReadonlyMap<number, Mistake> }
  | { type: 'mistake'; cell: number; mistake: Mistake }
  /** The digit is the same, but it now clashes with another cell, or with none. */
  | { type: 'mistakeChanged'; cell: number; mistake: Mistake }
  | { type: 'corrected'; cell: number }

/** Compares two states, so that entering, erasing, undo and redo all report the same events. */
export function eventsBetween(before: GameState | null, after: GameState): GameEvent[] {
  const current = mistakesOf(after)
  if (before?.puzzle !== after.puzzle) return [{ type: 'gameStarted', mistakes: current }]

  const old = mistakesOf(before)
  if (old === current) return []

  const events: GameEvent[] = []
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
  return events
}

const clashOf = (mistake: Mistake) => (mistake.kind === 'conflict' ? mistake.cell : null)
