import type { GameEvent } from '../game/events.ts'
import type { Mistake } from '../game/selectors.ts'
import { cellCenter } from '../layout/stage.ts'
import type { Cover, Covers } from './covers.ts'
import type { Plow, PlowJob } from './plow.ts'
import type { Launch } from './snowball.ts'
import type { Snowman } from './snowman.ts'
import { draw, svgElement } from './svg.ts'

interface Options {
  snowman: Snowman
  plow: Plow
  covers: Covers
  launch: Launch
  /** Where the outlines of clashing digits are drawn. */
  marks: SVGGElement
  onHit: (cell: number) => void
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
export function createDirector({ snowman, plow, covers, launch, marks, onHit }: Options) {
  const troubles = new Map<number, Trouble>()
  /** Corrected cells that the plow has not left for yet. */
  const waiting = new Map<number, { cover: Cover; job: PlowJob }>()

  function start(mistakes: ReadonlyMap<number, Mistake>) {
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
        if (trouble.clash !== null) onHit(trouble.clash)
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
      },
      onSweep: cover.sweepTo,
      onDone: cover.remove,
    }
    waiting.set(cell, { cover, job })
    plow.enqueue(job)
  }

  return {
    handle: (event: GameEvent) => {
      switch (event.type) {
        case 'gameStarted':
          start(event.mistakes)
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
      }
    },
  }
}

const clashOf = (mistake: Mistake) => (mistake.kind === 'conflict' ? mistake.cell : null)
