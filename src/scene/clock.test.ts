import { describe, expect, test } from 'vitest'
import { createClock } from './clock.ts'

describe('clock', () => {
  test('runs a tween from 0 to 1 and then drops it', () => {
    const clock = createClock()
    const seen: number[] = []
    clock.tween(100, (progress) => seen.push(progress))

    clock.advance(25)
    clock.advance(25)
    clock.advance(500)
    clock.advance(10)

    expect(seen).toEqual([0.25, 0.5, 1])
  })

  test('a cancelled tween stops where it is', () => {
    const clock = createClock()
    const seen: number[] = []
    const cancel = clock.tween(100, (progress) => seen.push(progress))

    clock.advance(50)
    cancel()
    clock.advance(50)

    expect(seen).toEqual([0.5])
  })

  test('a tween can cancel another one during the same frame', () => {
    const clock = createClock()
    const seen: number[] = []
    let cancelSecond = () => {}
    clock.tween(100, () => {
      cancelSecond()
    })
    cancelSecond = clock.tween(100, (progress) => seen.push(progress))

    clock.advance(10)

    expect(seen).toEqual([])
  })

  test('when calm, tweens jump to their end', () => {
    const clock = createClock()
    const seen: string[] = []
    clock.tween(100, (progress) => seen.push(`running ${String(progress)}`))

    clock.setCalm(true)
    clock.tween(100, (progress) => seen.push(`new ${String(progress)}`))
    clock.advance(200)

    expect(seen).toEqual(['running 1', 'new 1'])
    expect(clock.now).toBe(200)
  })
})
