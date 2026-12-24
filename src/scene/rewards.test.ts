import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createScene, type Scene } from './scene.ts'

let host: HTMLElement
let scene: Scene
const popDigit = vi.fn()

const run = (ms: number) => {
  for (let elapsed = 0; elapsed < ms; elapsed += 16) scene.advance(16)
}
const begin = (boxes: number) => {
  scene.handle({ type: 'gameStarted', mistakes: new Map(), boxes })
}
const reach = (boxes: number, ms = 0) => {
  scene.handle({ type: 'boxesChanged', boxes })
  run(ms)
}
const find = (selector: string) => {
  const element = host.querySelector(selector)
  if (!element) throw new Error(`No ${selector}`)
  return element
}
const isVisible = (selector: string) => find(selector).getAttribute('visibility') === 'visible'
const gifts = () =>
  [0, 1, 2, 3, 4, 5, 6, 7].filter((index) => isVisible(`[data-part="gift-${String(index)}"]`))
const lights = () => find('.cabin-light').getAttribute('opacity')
const mouth = () => find('[data-part="mouth"]').getAttribute('d')

beforeEach(() => {
  popDigit.mockClear()
  host = document.createElement('div')
  scene = createScene(host, {
    popDigit,
    onImpact: () => {},
    onSweep: () => {},
    onBoost: () => {},
    onTwinkle: () => {},
    onPoke: () => {},
    onWoken: () => {},
  })
  begin(0)
  run(16)
})

describe('completed boxes', () => {
  test('dress the snowman one part at a time', () => {
    expect(gifts()).toEqual([])
    for (let boxes = 1; boxes <= 8; boxes++) {
      reach(boxes, 500)
      expect(gifts()).toHaveLength(boxes)
      expect(gifts().at(-1)).toBe(boxes - 1)
    }
    expect(lights()).toBe('0.00')
    expect(isVisible('.friend')).toBe(false)
  })

  test('a part arrives gradually, and leaves at once when the box is reopened', () => {
    const scarf = () => Number(find('[data-part="gift-0"]').getAttribute('opacity'))
    reach(1, 64)
    expect(scarf()).toBeGreaterThan(0)
    expect(scarf()).toBeLessThan(1)

    reach(0, 16)
    expect(gifts()).toEqual([])
    run(600)
    expect(gifts()).toEqual([])
  })

  test('make him happy for a moment', () => {
    const smile = mouth()
    reach(1, 500)
    expect(mouth()).not.toBe(smile)
    run(1800)
    expect(mouth()).toBe(smile)
  })
})

describe('the ninth box', () => {
  test('lights the cabin, brings a friend and sends a wave over the board', () => {
    const smile = mouth()
    begin(8)
    reach(9, 1100)

    expect(gifts()).toHaveLength(8)
    expect(lights()).toBe('1.00')
    expect(isVisible('.friend')).toBe(true)
    expect(popDigit).toHaveBeenCalledTimes(81)

    find('.snowman').dispatchEvent(new Event('pointerdown'))
    run(20_000)
    expect(mouth()).not.toBe(smile)
  })

  test('replaces the wave of a line that was completed with it', () => {
    begin(8)
    reach(9)
    scene.handle({ type: 'lineCompleted', cells: [0, 1, 2] })
    expect(popDigit).toHaveBeenCalledTimes(81)
  })

  test('is undone by a new game, even while the friend is on the way', () => {
    begin(8)
    reach(9, 300)
    begin(0)
    run(1500)

    expect(gifts()).toEqual([])
    expect(lights()).toBe('0.00')
    expect(isVisible('.friend')).toBe(false)
  })
})

test('a restored game shows what was earned, without celebrating', () => {
  begin(3)
  scene.advance(16)
  expect(gifts()).toEqual([0, 1, 2])
  expect(find('[data-part="gift-2"]').getAttribute('opacity')).toBe('1.00')
  expect(popDigit).not.toHaveBeenCalled()
})

test('when calm, everything is in place at once', () => {
  scene.setCalm(true)
  reach(9)
  scene.advance(16)

  expect(gifts()).toHaveLength(8)
  expect(lights()).toBe('1.00')
  expect(isVisible('.friend')).toBe(true)
  expect(popDigit).not.toHaveBeenCalled()
})

test('a completed line pops from one end to the other', () => {
  scene.handle({ type: 'lineCompleted', cells: [0, 9, 18] })
  expect(popDigit.mock.calls).toEqual([
    [0, 0],
    [9, 32],
    [18, 64],
  ])
})

test('a hint makes him raise an arm and look at the place', () => {
  const arm = () => find('[data-part="right-arm"]').getAttribute('transform')
  const angle = () => Number(/rotate\((.+)\)/.exec(arm() ?? '')?.[1])
  scene.handle({ type: 'hinted', cells: [0, 1, 2] })
  run(260)
  expect(angle()).toBeLessThan(-40)
  expect(find('[data-part="head"]').getAttribute('transform')).toMatch(/translate\(-/)
  run(500)
  expect(Math.abs(angle())).toBeLessThan(5)
})
