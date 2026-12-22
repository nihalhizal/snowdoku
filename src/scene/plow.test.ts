import { beforeEach, describe, expect, test, vi } from 'vitest'
import { FLOOR } from '../layout/stage.ts'
import { type Clock, createClock } from './clock.ts'
import { createPlow, type Plow } from './plow.ts'
import { createSnowfield } from './snowfield.ts'

let clock: Clock
let plow: Plow
const puff = vi.fn()
const makeSnow = () =>
  createSnowfield({
    from: 0,
    to: 1000,
    initial: Array.from({ length: 41 }, () => 20),
    limit: () => 20,
    growth: 0,
  })
let snow = makeSnow()

const step = () => {
  clock.advance(16)
  plow.advance(16)
}

beforeEach(() => {
  puff.mockClear()
  clock = createClock()
  snow = makeSnow()
  plow = createPlow({ clock, snow, puff })
})

describe('idle plow', () => {
  test('clears the ground it drives over', () => {
    const start = plow.pose().x
    for (let frame = 0; frame < 300; frame++) step()

    expect(plow.pose().x).toBeGreaterThan(start + 200)
    expect(snow.heights[12]).toBe(3)
    expect(snow.heights[35]).toBe(20)
  })

  test('patrols the ground below the board, turning at both ends', () => {
    const directions: number[] = []
    // 56 seconds. One way takes about 16.
    for (let frame = 0; frame < 3500; frame++) {
      step()
      const { x, y, direction } = plow.pose()
      expect(x).toBeGreaterThan(100)
      expect(x).toBeLessThan(900)
      expect(Math.abs(y - FLOOR)).toBeLessThan(2)
      if (directions.at(-1) !== direction) directions.push(direction)
    }

    expect(directions).toEqual([1, -1, 1, -1])
    expect(puff).toHaveBeenCalledTimes(3)
  })

  test('drops its pile at the end of the road', () => {
    let largest = 0
    while (puff.mock.calls.length === 0) {
      largest = Math.max(largest, plow.pose().pile)
      step()
    }

    expect(largest).toBeGreaterThan(0.4)
    expect(plow.pose().pile).toBe(0)
  })

  test('stands still when calm', () => {
    clock.setCalm(true)
    const before = plow.pose()
    for (let frame = 0; frame < 100; frame++) step()

    expect(plow.pose()).toEqual(before)
    expect(snow.heights.every((height) => height === 20)).toBe(true)
  })
})
