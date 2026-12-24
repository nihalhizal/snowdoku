import { beforeEach, describe, expect, test, vi } from 'vitest'
import { cellCenter, FLOOR } from '../layout/stage.ts'
import { type Clock, createClock } from './clock.ts'
import { createPlow, type Plow } from './plow.ts'
import { createSnowfield } from './snowfield.ts'

let clock: Clock
let plow: Plow
const puff = vi.fn()
const smoke = vi.fn()
const onBoost = vi.fn()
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
  onBoost.mockClear()
  smoke.mockClear()
  clock = createClock()
  snow = makeSnow()
  plow = createPlow({ clock, snow, puff, smoke, onBoost })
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

test('sent home at any moment, it continues from where it is', () => {
  const nothing = () => {}
  const job = {
    center: cellCenter(20),
    onStart: nothing,
    onArrive: nothing,
    onSweep: nothing,
    onDone: nothing,
  }
  for (let frames = 1; frames < 130; frames += 4) {
    clock = createClock()
    plow = createPlow({ clock, snow: makeSnow(), puff, smoke, onBoost })
    plow.enqueue(job)
    for (let frame = 0; frame < frames; frame++) step()

    const before = plow.pose()
    plow.abandon()
    step()
    const after = plow.pose()

    expect(Math.abs(after.x - before.x)).toBeLessThan(10)
    expect(Math.abs(after.y - before.y)).toBeLessThan(10)
    expect(Math.abs(after.tilt - before.tilt)).toBeLessThan(3)
    expect(Math.abs(after.squash - before.squash)).toBeLessThan(0.06)
  }
})

describe('touched', () => {
  const travel = (frames: number) => {
    const start = plow.pose().x
    for (let frame = 0; frame < frames; frame++) step()
    return Math.abs(plow.pose().x - start)
  }

  test('it speeds up with smoke behind it, and slows down again', () => {
    const usual = travel(60)
    expect(smoke).not.toHaveBeenCalled()

    plow.boost()
    expect(travel(40)).toBeGreaterThan(usual * 2)
    expect(plow.pose().tilt).toBeLessThan(-4)
    expect(smoke.mock.calls.length).toBeGreaterThan(10)

    // Little more than a second in all.
    travel(50)
    smoke.mockClear()
    expect(travel(60)).toBeLessThan(usual * 1.15)
    expect(smoke).not.toHaveBeenCalled()
  })

  test('it reports speeding up once, however often it is touched meanwhile', () => {
    plow.boost()
    travel(5)
    plow.boost()
    expect(onBoost).toHaveBeenCalledTimes(1)

    travel(150)
    plow.boost()
    expect(onBoost).toHaveBeenCalledTimes(2)
  })

  test('the smoke comes out behind it in both directions', () => {
    const seen = new Set<number>()
    smoke.mockImplementation(({ x }: { x: number }) => {
      const { x: front, direction } = plow.pose()
      expect((front - x) * direction).toBeGreaterThan(30)
      seen.add(direction)
    })
    for (let touch = 0; touch < 6; touch++) {
      plow.boost()
      travel(100)
      expect(plow.pose().x).toBeGreaterThan(90)
      expect(plow.pose().x).toBeLessThan(910)
    }
    smoke.mockReset()
    expect(seen).toEqual(new Set([1, -1]))
  })

  test('it leaves its rest at the end of the road, facing back', () => {
    while (puff.mock.calls.length === 0) step()
    plow.boost()
    expect(plow.pose().direction).toBe(-1)
    expect(travel(30)).toBeGreaterThan(50)
  })

  test('it ignores touches while it clears a cell, and when calm', () => {
    const nothing = () => {}
    const center = cellCenter(20)
    plow.enqueue({ center, onStart: nothing, onArrive: nothing, onSweep: nothing, onDone: nothing })
    for (let frame = 0; frame < 20; frame++) step()
    expect(plow.pose().busy).toBe(true)
    plow.boost()
    while (plow.pose().busy) step()
    step()
    expect(smoke).not.toHaveBeenCalled()
    expect(plow.pose().tilt).toBeCloseTo(0)

    clock.setCalm(true)
    const still = plow.pose()
    plow.boost()
    travel(50)
    expect(plow.pose()).toEqual(still)
  })
})
