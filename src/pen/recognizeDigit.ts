import type { Digit } from '../engine/board.ts'
import { SHAPES } from './shapes.ts'

export interface Point {
  x: number
  y: number
}
export type Stroke = readonly Point[]

/** A point of a drawing, with the direction of the line through it. */
interface Mark extends Point {
  /** Twice the angle, as a vector, so that drawing a line backwards gives the same one. */
  dx: number
  dy: number
}

const MARKS = 32
/** How much a wrong direction weighs against a wrong place. */
const DIRECTION = 0.05
/** Drawings further than this from every shape are not digits. */
const FARTHEST = 0.02
/** The best shape must beat the shapes of every other digit by this factor. */
const CLEARLY = 0.8

const templates = SHAPES.flatMap(([digit, strokes]) => {
  const marks = marksOf(strokes.map((stroke) => stroke.map(([x, y]) => ({ x, y }))))
  return marks ? [{ digit, marks }] : []
})

/**
 * Reads a handwritten digit, or returns null when it is not sure: a wrong guess would cost
 * the player a life. Compares the drawing with known shapes as clouds of points, so the order
 * and the direction of the strokes do not matter.
 */
export function recognizeDigit(strokes: readonly Stroke[]): Digit | null {
  const drawing = marksOf(strokes)
  if (!drawing) return null

  const best = new Map<Digit, number>()
  for (const { digit, marks } of templates) {
    const distance = (distanceOf(drawing, marks) + distanceOf(marks, drawing)) / 2
    best.set(digit, Math.min(distance, best.get(digit) ?? Infinity))
  }
  const [first, second] = [...best].toSorted(([, a], [, b]) => a - b)
  if (!first || !second) return null
  return first[1] < FARTHEST && first[1] < second[1] * CLEARLY ? first[0] : null
}

/** Mean squared distance from every mark to the nearest one of the other drawing. */
function distanceOf(from: readonly Mark[], to: readonly Mark[]): number {
  const nearest = from.map((mark) =>
    Math.min(
      ...to.map((other) => {
        const place = (mark.x - other.x) ** 2 + (mark.y - other.y) ** 2
        const direction = (1 - mark.dx * other.dx - mark.dy * other.dy) / 2
        return place + DIRECTION * direction
      }),
    ),
  )
  return nearest.reduce((sum, distance) => sum + distance, 0) / from.length
}

/** Evenly spaced marks along all strokes, centered, in a drawing that is 1 high or wide. */
function marksOf(strokes: readonly Stroke[]): Mark[] | null {
  const lines = strokes.flatMap((stroke) =>
    stroke.slice(1).map((end, index) => {
      const start = stroke[index] ?? end
      return { start, end, length: Math.hypot(end.x - start.x, end.y - start.y) }
    }),
  )
  const total = lines.reduce((sum, { length }) => sum + length, 0)
  if (total === 0) return null

  const marks: Mark[] = []
  let passed = 0
  for (const { start, end, length } of lines) {
    // The k-th mark lies in the middle of the k-th of 32 equal parts.
    for (;;) {
      const along = ((marks.length + 0.5) / MARKS) * total - passed
      if (marks.length === MARKS || along > length) break
      const angle = 2 * Math.atan2(end.y - start.y, end.x - start.x)
      const p = length === 0 ? 0 : along / length
      marks.push({
        x: start.x + (end.x - start.x) * p,
        y: start.y + (end.y - start.y) * p,
        dx: Math.cos(angle),
        dy: Math.sin(angle),
      })
    }
    passed += length
  }

  const xs = marks.map(({ x }) => x)
  const ys = marks.map(({ y }) => y)
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
  if (size === 0) return null
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
  const [middleX, middleY] = [mean(xs), mean(ys)]
  return marks.map((mark) => ({
    ...mark,
    x: (mark.x - middleX) / size,
    y: (mark.y - middleY) / size,
  }))
}
