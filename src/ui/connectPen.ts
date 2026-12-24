import type { Digit } from '../engine/board.ts'
import { type Point, recognizeDigit } from '../pen/recognizeDigit.ts'
import { cellAt } from './focusCell.ts'

/** A digit can need a second stroke. This long without one means that it is finished. */
const PAUSE = 600
/** How far a second stroke may start outside the cell, and any stroke may run out, in cells. */
const NEAR = 0.12
const OUT = 0.6
/** Anything smaller is a tap, in cells. */
const TAP = 0.25

interface Options {
  select: (cell: number) => void
  write: (cell: number, digit: Digit) => void
  /** The drawing did not look like one digit. */
  onUnclear: () => void
}

interface Drawing {
  cell: number
  box: DOMRect
  strokes: Point[][]
}

/**
 * Lets a pen write digits into the cells of `grid`. A tap only selects, and a line that leaves
 * its cell stops being ink: the selection then follows the pen. Returns a stop function.
 */
export function connectPen(grid: HTMLElement, { select, write, onUnclear }: Options): () => void {
  let drawing: Drawing | null = null
  let pen: { id: number; writes: boolean } | null = null
  let timer = 0

  const ink = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  ink.setAttribute('class', 'ink')
  ink.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  ink.append(path)
  document.body.append(ink)

  function draw() {
    path.setAttribute(
      'd',
      drawing?.strokes
        .map(
          (stroke) => `M${stroke.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`,
        )
        .join('') ?? '',
    )
  }

  function clear() {
    window.clearTimeout(timer)
    drawing = null
    draw()
  }

  function finish() {
    if (!drawing) return
    const { cell, box, strokes } = drawing
    clear()
    const written = strokes.filter((stroke) => sizeOf(stroke) > box.width * TAP)
    if (written.length === 0) return
    const digit = recognizeDigit(written)
    if (digit) write(cell, digit)
    else onUnclear()
  }

  const isIn = ({ box }: Drawing, { x, y }: Point, margin: number) => {
    const reach = box.width * margin
    return (
      x > box.left - reach && x < box.right + reach && y > box.top - reach && y < box.bottom + reach
    )
  }

  function onDown(event: PointerEvent) {
    if (event.pointerType !== 'pen') {
      // The hand that holds the pen rests on the screen.
      if (drawing || pen) event.stopPropagation()
      return
    }
    if (event.button !== 0) return
    const point = { x: event.clientX, y: event.clientY }
    window.clearTimeout(timer)
    if (drawing && isIn(drawing, point, NEAR)) {
      // Another stroke of the same digit, even if it starts on the edge of the next cell.
      event.stopPropagation()
      drawing.strokes.push([point])
    } else {
      finish()
      const cell = cellAt(event.target)
      if (!cell) return
      drawing = { cell: cell.index, box: cell.element.getBoundingClientRect(), strokes: [[point]] }
    }
    pen = { id: event.pointerId, writes: true }
    grid.setPointerCapture(event.pointerId)
  }

  function onMove(event: PointerEvent) {
    if (event.pointerId !== pen?.id) return
    if (pen.writes && drawing) {
      // Browsers deliver a frame's worth of points at once.
      const all = event.getCoalescedEvents()
      const points = (all.length > 0 ? all : [event]).map(({ clientX: x, clientY: y }) => ({
        x,
        y,
      }))
      drawing.strokes.at(-1)?.push(...points)
      if (isIn(drawing, { x: event.clientX, y: event.clientY }, OUT)) {
        draw()
        return
      }
      pen.writes = false
      clear()
    }
    const cell = cellAt(document.elementFromPoint(event.clientX, event.clientY))
    if (cell) select(cell.index)
  }

  function onUp(event: PointerEvent) {
    if (event.pointerId !== pen?.id) return
    pen = null
    if (drawing) timer = window.setTimeout(finish, PAUSE)
  }

  function onCancel(event: PointerEvent) {
    if (event.pointerId !== pen?.id) return
    pen = null
    clear()
  }

  /** Otherwise the page would scroll under the pen. Fingers still scroll it. */
  function onTouchStart(event: TouchEvent) {
    if (pen || drawing) event.preventDefault()
  }

  grid.addEventListener('pointerdown', onDown)
  grid.addEventListener('pointermove', onMove)
  grid.addEventListener('pointerup', onUp)
  grid.addEventListener('pointercancel', onCancel)
  grid.addEventListener('touchstart', onTouchStart, { passive: false })

  return () => {
    clear()
    ink.remove()
    grid.removeEventListener('pointerdown', onDown)
    grid.removeEventListener('pointermove', onMove)
    grid.removeEventListener('pointerup', onUp)
    grid.removeEventListener('pointercancel', onCancel)
    grid.removeEventListener('touchstart', onTouchStart)
  }
}

function sizeOf(stroke: readonly Point[]) {
  const xs = stroke.map(({ x }) => x)
  const ys = stroke.map(({ y }) => y)
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
}
