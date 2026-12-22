import { beforeEach, describe, expect, test } from 'vitest'
import { type Clock, createClock } from './clock.ts'
import { createSnowman, type Snowman } from './snowman.ts'

let clock: Clock
let snowman: Snowman

/** Advances in 60 Hz frames, like the browser does. */
function run(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 16) {
    clock.advance(16)
    snowman.advance(16)
  }
}

beforeEach(() => {
  clock = createClock()
  snowman = createSnowman(clock)
})

describe('snowman', () => {
  test('turns his head towards a point, gradually', () => {
    snowman.lookAt({ x: snowman.x - 500, y: 1000 })

    run(32)
    const early = snowman.pose().look.x
    run(2000)
    const { look } = snowman.pose()

    expect(early).toBeLessThan(0)
    expect(look.x).toBeLessThan(early)
    expect(look.y).toBeGreaterThan(0)
    expect(Math.hypot(look.x, look.y)).toBeCloseTo(1)
  })

  test('breathes and blinks', () => {
    const breaths = new Set<boolean>()
    const eyes = new Set<string>()
    for (let frame = 0; frame < 300; frame++) {
      run(16)
      breaths.add(snowman.pose().breath > 0)
      eyes.add(snowman.pose().eyes)
    }

    expect(breaths.size).toBe(2)
    expect(eyes).toEqual(new Set(['open', 'shut']))
  })

  test('dozes off after 25 seconds without input', () => {
    run(24_900)
    expect(snowman.pose().doze).toBe(0)

    run(1200)
    expect(snowman.pose()).toMatchObject({ doze: 1, eyes: 'shut', mouth: 'asleep' })
  })

  test('input postpones the doze', () => {
    run(24_000)
    snowman.wake()
    run(24_000)

    expect(snowman.pose().doze).toBe(0)
  })

  test('does not doze off while something needs his attention', () => {
    snowman.setMayDoze(false)
    run(60_000)
    expect(snowman.pose().doze).toBe(0)
  })

  test('wakes from wherever the doze is, without a jump', () => {
    run(25_300)
    const before = snowman.pose().doze
    expect(before).toBeGreaterThan(0)
    expect(before).toBeLessThan(0.5)

    snowman.wake()
    run(16)
    expect(snowman.pose().doze).toBeLessThan(before)
    expect(snowman.pose().doze).toBeGreaterThan(before * 0.8)
    run(300)
    expect(snowman.pose().doze).toBe(0)
  })

  test('is happy for a moment when touched, and wakes up', () => {
    run(27_000)
    snowman.poke()
    run(300)

    expect(snowman.pose()).toMatchObject({ doze: 0, eyes: 'happy', mouth: 'happy' })
    expect(snowman.pose().hop).toBeGreaterThan(0)

    run(1100)
    expect(snowman.pose()).toMatchObject({ mouth: 'smile', hop: 0 })
  })

  test('repeated touches never make him jump to a new height', () => {
    let previous = 0
    for (let touch = 0; touch < 20; touch++) {
      snowman.poke()
      for (let frame = 0; frame < 5; frame++) {
        run(16)
        const { hop } = snowman.pose()
        // 18 units in a quarter of 520 ms is about 3.5 units per frame.
        expect(Math.abs(hop - previous)).toBeLessThan(5)
        previous = hop
      }
    }
  })

  test('when calm, shows states without moving between them', () => {
    clock.setCalm(true)
    snowman.lookAt({ x: snowman.x + 100, y: 146 })
    run(16)
    expect(snowman.pose()).toMatchObject({ look: { x: 1, y: 0 }, breath: 0, eyes: 'open' })

    snowman.poke()
    expect(snowman.pose()).toMatchObject({ hop: 0, squash: 0, mouth: 'happy' })

    run(26_000)
    expect(snowman.pose().doze).toBe(1)
  })
})
