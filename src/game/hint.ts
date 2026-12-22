import type { Board } from '../engine/board.ts'
import { nextDigit } from '../engine/nextDigit.ts'
import type { Step } from '../engine/techniques.ts'

/** A guided path to the next digit. Each step first says where to look, then why. */
export interface Hint {
  /** Never empty. Only the last step places a digit. */
  steps: readonly Step[]
  index: number
  /** The current step has been explained, not only pointed at. */
  explained: boolean
}

/** What another press on the hint button shows. Null when no known technique helps. */
export function nextHint(hint: Hint | null, board: Board): Hint | null {
  if (hint && !hint.explained) return { ...hint, explained: true }
  if (hint && hint.index + 1 < hint.steps.length) {
    return { ...hint, index: hint.index + 1, explained: false }
  }
  const steps = hint?.steps ?? nextDigit(board)
  return steps.length > 0 ? { steps, index: 0, explained: false } : null
}

export const currentStep = ({ steps, index }: Hint): Step => {
  const step = steps[index]
  if (!step) throw new Error('A hint always has a current step')
  return step
}

/** The units to look at. A single belongs to three units, and its box is the easiest to scan. */
export const unitsToSearch = ({ technique, units }: Step) =>
  technique === 'nakedSingle' ? units.slice(0, 1) : units

/** The cells to mark on the board. */
export function hintedCells(hint: Hint | null): readonly number[] {
  if (!hint) return []
  const step = currentStep(hint)
  return hint.explained ? step.cells : unitsToSearch(step).flatMap((unit) => unit.cells)
}
