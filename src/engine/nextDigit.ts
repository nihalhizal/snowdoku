import { at } from './at.ts'
import { bitOf } from './bits.ts'
import { type Board, DIGITS } from './board.ts'
import { candidatesOf, type CellDigit, findStep, type Step } from './techniques.ts'

/**
 * The reasoning that leads to the next digit: any eliminations it depends on, then
 * the step that places it. Empty when the known techniques cannot place anything.
 */
export function nextDigit(board: Board): readonly Step[] {
  const candidates = [...candidatesOf(board)]
  const steps: Step[] = []
  /** Which step ruled out a candidate. */
  const ruledOutBy = new Map<string, Step>()

  for (let step = findStep(candidates); step; step = findStep(candidates)) {
    steps.push(step)
    if (step.placement) return withoutDetours(steps, step, ruledOutBy)
    for (const elimination of step.eliminations) {
      const { cell, digit } = elimination
      candidates[cell] = at(candidates, cell) & ~bitOf(digit)
      ruledOutBy.set(keyOf(elimination), step)
    }
  }
  return []
}

/** The solver takes any deduction it finds. Keeps only those that `last` builds on. */
function withoutDetours(steps: readonly Step[], last: Step, ruledOutBy: Map<string, Step>) {
  const needed = new Set([last])
  // A set also visits the items that are added along the way.
  for (const step of needed) {
    for (const absent of premisesOf(step)) {
      const source = ruledOutBy.get(keyOf(absent))
      if (source) needed.add(source)
    }
  }
  return steps.filter((step) => needed.has(step))
}

/** The candidates that must be absent for the step to hold. */
function premisesOf({ technique, digits, cells, units }: Step): CellDigit[] {
  if (technique === 'nakedSingle' || technique === 'nakedPair') {
    const others = DIGITS.filter((digit) => !digits.includes(digit))
    return cells.flatMap((cell) => others.map((digit) => ({ cell, digit })))
  }
  const outside = units.flatMap((unit) => unit.cells.filter((cell) => !cells.includes(cell)))
  return outside.flatMap((cell) => digits.map((digit) => ({ cell, digit })))
}

const keyOf = ({ cell, digit }: CellDigit) => `${String(cell)}:${String(digit)}`
