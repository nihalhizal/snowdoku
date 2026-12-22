import { describe, expect, test } from 'vitest'
import { createSnowfield } from './snowfield.ts'

const field = () =>
  createSnowfield({
    from: 0,
    to: 100,
    initial: Array.from({ length: 11 }, () => 10),
    limit: () => 20,
    growth: 0.01,
  })

describe('snowfield', () => {
  test('gathers snow up to its limit', () => {
    const snow = field()

    snow.gather(100)
    expect(snow.heights[5]).toBeCloseTo(11)

    snow.gather(100_000)
    expect(snow.heights[5]).toBe(20)
  })

  test('is cleared only around the plow, down to a thin layer', () => {
    const snow = field()

    snow.clear(50, 1000)

    expect(snow.heights).toEqual([10, 10, 10, 3, 3, 3, 3, 10, 10, 10, 10])
  })

  test('draws a closed outline above the given ground', () => {
    const path = field().outline(200)

    expect(path).toMatch(/^M0 207L0 190.*L100 207z$/)
    expect(path).not.toContain('NaN')
  })
})
