import { beforeEach, describe, expect, test } from 'vitest'
import { cellCenter } from '../layout/stage.ts'
import { createScene, type Scene } from './scene.ts'

let host: HTMLElement
let scene: Scene

function run(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 16) scene.advance(16)
}

beforeEach(() => {
  host = document.createElement('div')
  scene = createScene(host, {
    popDigit: () => {},
    onImpact: () => {},
    onSweep: () => {},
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
