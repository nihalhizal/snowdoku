import { beforeEach, describe, expect, test, vi } from 'vitest'
import { cellCenter } from '../layout/stage.ts'
import { createScene, type Scene } from './scene.ts'

let host: HTMLElement
let scene: Scene
const onTwinkle = vi.fn()

function run(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 16) scene.advance(16)
}

beforeEach(() => {
  onTwinkle.mockClear()
  host = document.createElement('div')
  scene = createScene(host, {
    popDigit: () => {},
    onImpact: () => {},
    onSweep: () => {},
    onBoost: () => {},
    onTwinkle,
    onPoke: () => {},
    onWoken: () => {},
  })
  scene.lookAt(cellCenter(40))
})

describe('scene', () => {
  test('moves over time without producing broken coordinates', () => {
    const before = host.innerHTML
    for (let second = 0; second < 40; second++) {
      run(1000)
      expect(host.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    }

    expect(host.innerHTML).not.toBe(before)
  })

  test('does not collect elements over time', () => {
    const count = host.querySelectorAll('*').length
    run(60_000)

    // Up to seven bits of loose snow may be in the air.
    expect(host.querySelectorAll('*').length).toBeLessThanOrEqual(count + 7)
  })

  test('holds completely still when calm', () => {
    // Loose snow is in the air right after the plow reaches the end of its road.
    run(11_800)
    scene.setCalm(true)
    scene.advance(16)
    const still = host.innerHTML
    run(5000)

    expect(host.innerHTML).toBe(still)
  })

  test('leaves nothing behind', () => {
    run(100)
    scene.destroy()

    expect(host.childElementCount).toBe(0)
  })
})

describe('the lights on the roof', () => {
  const lights = () =>
    [...host.querySelectorAll('.cabin-bulb')].map((bulb) => Number(bulb.getAttribute('opacity')))
  const touch = () => {
    host.querySelector('.cabin')?.dispatchEvent(new Event('pointerdown'))
  }

  test('blink in turns when the cabin is touched, and then shine again', () => {
    run(16)
    expect(new Set(lights())).toEqual(new Set([1]))

    touch()
    run(1100)
    const [first = 0, second = 0] = lights()
    expect(Math.abs(first - second)).toBeGreaterThan(0.5)

    run(4000)
    expect(new Set(lights())).toEqual(new Set([1]))
  })

  test('never jump, whenever the cabin is touched again', () => {
    let before = lights()
    for (let frame = 0; frame < 400; frame++) {
      if (frame % 37 === 0) touch()
      scene.advance(16)
      const now = lights()
      now.forEach((light, index) => {
        expect(Math.abs(light - (before[index] ?? 1))).toBeLessThan(0.15)
      })
      before = now
    }
  })

  test('report a touch once while they blink', () => {
    touch()
    run(1000)
    touch()
    expect(onTwinkle).toHaveBeenCalledTimes(1)

    run(3000)
    touch()
    expect(onTwinkle).toHaveBeenCalledTimes(2)
  })

  test('stay on when calm', () => {
    scene.setCalm(true)
    touch()
    run(500)
    expect(new Set(lights())).toEqual(new Set([1]))
    expect(onTwinkle).not.toHaveBeenCalled()
  })
})
