import { describe, expect, test } from 'vitest'
import type { Digit } from '../engine/board.ts'
import { createRng } from '../engine/rng.ts'
import { type Point, recognizeDigit, type Stroke } from './recognizeDigit.ts'

/** Points along an ellipse. Angles are in degrees, clockwise from the right. */
const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number): Stroke =>
  Array.from({ length: 17 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / 16) * Math.PI) / 180
    return { x: x + rx * Math.cos(angle), y: y + ry * Math.sin(angle) }
  })
const line = (...points: [number, number][]): Stroke => points.map(([x, y]) => ({ x, y }))

/** Built from arcs and lines, not from the shapes that the recognizer knows. */
const DRAWINGS: [Digit, string, Stroke[]][] = [
  [1, 'a line', [line([10, 0], [6, 100])]],
  [1, 'with a flag', [line([0, 22], [20, 0], [20, 100])]],
  [2, 'round', [[...arc(30, 28, 28, 28, 190, 400), ...line([0, 100], [62, 100])]]],
  [3, 'round', [[...arc(28, 25, 26, 25, 200, 440), ...arc(28, 75, 30, 25, 275, 515)]]],
  [4, 'open', [line([14, 0], [4, 58], [64, 56]), line([48, 22], [44, 100])]],
  [4, 'closed, in one stroke', [line([46, 100], [48, 0], [2, 66], [66, 66])]],
  [
    5,
    'with the bar last',
    [[...line([12, 2], [9, 44]), ...arc(28, 68, 30, 31, 235, 510)], line([12, 2], [56, 0])],
  ],
  [5, 'in one stroke', [[...line([56, 0], [12, 1], [9, 44]), ...arc(28, 68, 30, 31, 235, 510)]]],
  [6, 'round', [[...arc(56, 66, 54, 66, 265, 180), ...arc(30, 72, 28, 28, 180, -190)]]],
  [7, 'plain', [line([0, 2], [56, 0], [24, 100])]],
  [7, 'with a bar', [line([0, 2], [58, 0], [26, 100]), line([16, 50], [54, 48])]],
  [8, 'two circles', [arc(30, 24, 22, 24, -90, 270), arc(30, 74, 28, 26, -90, 270)]],
  [9, 'straight', [[...arc(30, 28, 27, 28, 0, -360), ...line([57, 28], [54, 100])]]],
  [9, 'with a curved tail', [[...arc(30, 28, 27, 28, 0, -360), ...arc(18, 60, 39, 40, -20, 110)]]],
]

/** Draws like a hurried hand: tilted, slanted, stretched and a little shaky. */
function byHand(strokes: Stroke[], rng: () => number): Stroke[] {
  const spread = (amount: number) => (rng() * 2 - 1) * amount
  const angle = spread(0.14)
  const slant = spread(0.2)
  const stretch = 1 + spread(0.18)
  const waves = [spread(2.5), spread(2.5), rng() * 6, rng() * 6] as const
  return strokes.map((stroke) =>
    stroke.map(({ x, y }): Point => {
      const wide = x * stretch - y * slant + waves[0] * Math.sin(y / 14 + waves[2])
      const high = y + waves[1] * Math.sin(x / 14 + waves[3])
      return {
        x: 300 + (wide * Math.cos(angle) - high * Math.sin(angle)) * 0.5,
        y: 80 + (wide * Math.sin(angle) + high * Math.cos(angle)) * 0.5,
      }
    }),
  )
}

describe('recognizeDigit', () => {
  test.each(DRAWINGS)('reads a %i, %s', (digit, _, strokes) => {
    expect(recognizeDigit(strokes)).toBe(digit)
  })

  test('does not care about the direction or the order of the strokes', () => {
    for (const [digit, , strokes] of DRAWINGS) {
      expect(recognizeDigit(strokes.map((stroke) => stroke.toReversed()).toReversed())).toBe(digit)
    }
  })

  test('reads hurried writing, and rather asks again than guess wrong', () => {
    const rng = createRng(2026)
    let right = 0
    const wrong: string[] = []
    const total = DRAWINGS.length * 100
    for (const [digit, name, strokes] of DRAWINGS) {
      for (let i = 0; i < 100; i++) {
        const read = recognizeDigit(byHand(strokes, rng))
        if (read === digit) right++
        else if (read !== null) wrong.push(`${String(digit)} ${name} as ${String(read)}`)
      }
    }
    expect(right / total).toBeGreaterThan(0.98)
    expect(wrong).toEqual([])
  })

  test.each<[string, Stroke[]]>([
    ['nothing', []],
    ['a dot', [line([5, 5], [5, 5])]],
    ['a flat line', [line([0, 0], [100, 4])]],
    ['a cross', [line([0, 0], [100, 100]), line([100, 0], [0, 100])]],
    ['a circle', [arc(50, 50, 50, 50, 0, 360)]],
    ['a scribble', [line([0, 0], [100, 20], [0, 40], [100, 60], [0, 80], [100, 100])]],
  ])('does not read %s', (_, strokes) => {
    expect(recognizeDigit(strokes)).toBeNull()
  })
})
