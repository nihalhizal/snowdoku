import { CELL_COUNT } from '../engine/board.ts'
import type { GameEvent } from '../game/events.ts'
import type { Mistake } from '../game/selectors.ts'
import { BOARD_TOP, cellCenter } from '../layout/stage.ts'
import type { Cover, Covers } from './covers.ts'
import type { Plow, PlowJob } from './plow.ts'
import type { Launch } from './snowball.ts'
import type { Rewards } from './rewards.ts'
import type { Snowman } from './snowman.ts'
import { draw, svgElement } from './svg.ts'

interface Options {
  snowman: Snowman
  plow: Plow
  covers: Covers
  launch: Launch
  rewards: Rewards
  /** Where the outlines of clashing digits are drawn. */
  marks: SVGGElement
  onImpact: () => void
  onSweep: () => void
  /** Makes a digit jump out for a moment, after `delay` milliseconds. */
  popDigit: (cell: number, delay?: number) => void
}

/** What the scene shows for one mistake that is still on the board. */
interface Trouble {
  cover: Cover
  /** The cell it clashes with, if any. */
  clash: number | null
  /** The player has been shown the clash. */
  shown: boolean
  outline: SVGRectElement
  cancelThrow: () => void
}

/** Turns game events into what the characters do. */
export function createDirector({
  snowman,
  plow,
  covers,
  launch,
  rewards,
  marks,
  onImpact,
  onSweep,
  popDigit,
}: Options) {
  const troubles = new Map<number, Trouble>()
  /** Corrected cells that the plow has not left for yet. */
  const waiting = new Map<number, { cover: Cover; job: PlowJob }>()
  let shownBoxes = 0

  function start(mistakes: ReadonlyMap<number, Mistake>, boxes: number) {
    shownBoxes = boxes
    rewards.show(boxes, { settled: true })
    snowman.beHappy(boxes === 9 ? Infinity : 0)
    for (const trouble of troubles.values()) dismiss(trouble)
    troubles.clear()
    waiting.clear()
    plow.abandon()
    covers.clear()
    for (const [cell, mistake] of mistakes) {
      const cover = covers.add(cell, { settled: true })
      outline(track(cell, cover, mistake, true))
    }
  }

  function track(cell: number, cover: Cover, mistake: Mistake, shown: boolean): Trouble {
    const trouble = {
      cover,
      clash: clashOf(mistake),
      shown,
      outline: svgElement('rect', { class: 'clash', width: 90, height: 90, rx: 15 }),
      cancelThrow: () => {},
    }
    troubles.set(cell, trouble)
    return trouble
  }

  function dismiss(trouble: Trouble) {
    trouble.cancelThrow()
    trouble.outline.remove()
  }

  function outline(trouble: Trouble) {
    if (!trouble.shown || trouble.clash === null) {
      trouble.outline.remove()
      return
    }
    const { x, y } = cellCenter(trouble.clash)
    draw(trouble.outline, 'x', String(x - 45))
    draw(trouble.outline, 'y', String(y - 45))
    marks.append(trouble.outline)
  }

  /** Snow that is still on the cell stays there. */
  function takeCover(cell: number): Cover | undefined {
    const trouble = troubles.get(cell)
    if (trouble) {
      dismiss(trouble)
      return trouble.cover
    }
    const corrected = waiting.get(cell)
    if (!corrected || !plow.withdraw(corrected.job)) return undefined
    waiting.delete(cell)
    return corrected.cover
  }

  function mistake(cell: number, details: Mistake) {
    const cover = takeCover(cell) ?? covers.add(cell)
    const trouble = track(cell, cover, details, details.kind === 'wrong')
    if (details.kind === 'wrong') {
      snowman.shakeHead()
      return
    }
    const target = cellCenter(details.cell)
    trouble.cancelThrow = snowman.throwAt(target, (hand) => {
      trouble.cancelThrow = launch(hand, target, () => {
        trouble.shown = true
        outline(trouble)
        if (trouble.clash === null) return
        popDigit(trouble.clash)
        onImpact()
      })
    })
  }

  function corrected(cell: number) {
    const trouble = troubles.get(cell)
    if (!trouble) return
    dismiss(trouble)
    troubles.delete(cell)

    const { cover } = trouble
    const center = cellCenter(cell)
    const job: PlowJob = {
      center,
      onStart: () => {
        waiting.delete(cell)
      },
      onArrive: () => {
        snowman.lookAt(center)
        onSweep()
      },
      onSweep: cover.sweepTo,
      onDone: cover.remove,
    }
    waiting.set(cell, { cover, job })
    plow.enqueue(job)
  }

  function reward(boxes: number) {
    const earned = boxes > shownBoxes
    shownBoxes = boxes
    rewards.show(boxes)
    if (!earned) return
    if (boxes < 9) {
      snowman.beHappy(1800)
      snowman.jumpForJoy(2, 28, 520)
      return
    }
    snowman.beHappy(Infinity)
    snowman.jumpForJoy(4, 30, 1500)
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      const { x, y } = cellCenter(cell)
      popDigit(cell, Math.hypot(x - snowman.x, y - BOARD_TOP) * 0.8)
    }
  }

  return {
    handle: (event: GameEvent) => {
      switch (event.type) {
        case 'gameStarted':
          start(event.mistakes, event.boxes)
          break
        case 'mistake':
          mistake(event.cell, event.mistake)
          break
        case 'mistakeChanged': {
          const trouble = troubles.get(event.cell)
          if (!trouble) break
          trouble.clash = clashOf(event.mistake)
          outline(trouble)
          break
        }
        case 'corrected':
          corrected(event.cell)
          break
        case 'boxesChanged':
          reward(event.boxes)
          break
        case 'lineCompleted':
          // Solving the puzzle already sends a wave over the whole board.
          if (shownBoxes === 9) break
          event.cells.forEach((cell, index) => {
            popDigit(cell, index * 32)
          })
          break
        case 'hinted': {
          const middle = event.cells[Math.floor(event.cells.length / 2)]
          if (middle !== undefined) snowman.lookAt(cellCenter(middle))
          snowman.point()
        }
      }
    },
  }
}

const clashOf = (mistake: Mistake) => (mistake.kind === 'conflict' ? mistake.cell : null)
