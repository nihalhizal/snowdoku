import { at } from './at.ts'
import { bitOf } from './bits.ts'
import { type Board, type CellValue, PEERS } from './board.ts'
import { candidatesOf, findStep, type Step } from './techniques.ts'

export interface HumanSolution {
  steps: readonly Step[]
  /** The board as far as the known techniques can take it. */
  board: Board
  solved: boolean
}

/** Solves without guessing, always taking the easiest deduction available. */
export function solveWithTechniques(start: Board): HumanSolution {
  const board: CellValue[] = [...start]
  const candidates = [...candidatesOf(start)]
  const steps: Step[] = []

  for (let step = findStep(candidates); step; step = findStep(candidates)) {
    steps.push(step)
    if (step.placement) {
      const { cell, digit } = step.placement
      board[cell] = digit
      candidates[cell] = 0
      for (const peer of at(PEERS, cell)) {
        candidates[peer] = at(candidates, peer) & ~bitOf(digit)
      }
    }
    for (const { cell, digit } of step.eliminations) {
      candidates[cell] = at(candidates, cell) & ~bitOf(digit)
    }
  }

  return { steps, board, solved: !board.includes(0) }
}
