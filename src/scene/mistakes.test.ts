import * as fc from 'fast-check'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { type Digit, DIGITS, parseBoard } from '../engine/board.ts'
import type { Puzzle } from '../engine/generator.ts'
import { eventsBetween } from '../game/events.ts'
import { type Action, createGame, type GameState, reduce } from '../game/game.ts'
import { mistakesOf } from '../game/selectors.ts'
import { cellCenter } from '../layout/stage.ts'
import { createScene, type Scene } from './scene.ts'

// Row 1 is 5 3 _ _ 7 _ _ _ _, and its solution is 5 3 4 6 7 8 9 1 2.
const PUZZLE: Puzzle = {
  seed: 0,
  difficulty: 'easy',
  puzzle: parseBoard(
    '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
  ),
  solution: parseBoard(
    '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
  ),
}

let host: HTMLElement
let scene: Scene
let game: GameState
const popDigit = vi.fn<(cell: number, delay: number) => void>()
const onImpact = vi.fn()
const onSweep = vi.fn()
const poppedCells = () => popDigit.mock.calls.map(([cell]) => cell)

/** Plays the action like the app does, then lets the scene run. */
function act(action: Action, ms = 0) {
  const before = game
  game = reduce(game, action)
  for (const event of eventsBetween(before, game)) scene.handle(event)
  run(ms)
}

const enter = (digit: Digit, ms = 0) => {
  act({ type: 'enter', digit }, ms)
}
const select = (cell: number) => {
  act({ type: 'select', cell })
}
const undo = (ms = 0) => {
  act({ type: 'undo' }, ms)
}

function run(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 16) scene.advance(16)
}

const all = (selector: string) => [...host.querySelectorAll(selector)]
const covers = () => all('.snow-cover').length
const balls = () => all('.snowball').length
const mouth = () => host.querySelector('[data-part="mouth"]')?.getAttribute('d')
const plowY = () => Number(/translate\(\S+ ([\d.]+)\)/.exec(plowTransform())?.[1])
const plowTransform = () =>
  host.querySelector('[data-part="wheels"]')?.parentElement?.getAttribute('transform') ?? ''
const outlines = () =>
  all('.clash')
    .map((rect) => [Number(rect.getAttribute('x')) + 45, Number(rect.getAttribute('y')) + 45])
    .sort()
const center = (cell: number) => [cellCenter(cell).x, cellCenter(cell).y]

function open(calm = false) {
  popDigit.mockClear()
  onImpact.mockClear()
  onSweep.mockClear()
  host = document.createElement('div')
  scene = createScene(host, {
    popDigit,
    onImpact,
    onSweep,
    onBoost: () => {},
    onTwinkle: () => {},
    onPoke: () => {},
    onWoken: () => {},
  })
  scene.setCalm(calm)
  // These tests are about the scene, so the game must not end after three mistakes.
  game = { ...createGame(PUZZLE), lives: 1000 }
  for (const event of eventsBetween(null, game)) scene.handle(event)
}

beforeEach(() => {
  open()
})

describe('a clashing mistake', () => {
  test('is covered with snow, and a snowball shows what it clashes with', () => {
    enter(5)
    expect(covers()).toBe(1)
    expect(balls()).toBe(0)

    run(500)
    expect(balls()).toBe(1)
    expect(outlines()).toEqual([])

    run(700)
    expect(balls()).toBe(0)
    expect(outlines()).toEqual([center(0)])
    expect(poppedCells()).toEqual([0])
    expect(covers()).toBe(1)
  })

  test('two quick mistakes each get their snowball', () => {
    enter(5, 100)
    select(3)
    enter(3, 1500)

    expect(covers()).toBe(2)
    expect(poppedCells().sort()).toEqual([0, 1])
  })
})

test('a mistake without a clash gets a shake of the head and no snowball', () => {
  const smile = mouth()
  enter(1)
  let seen = 0
  for (let frame = 0; frame < 100; frame++) {
    run(16)
    seen += balls()
    if (frame === 10) expect(mouth()).not.toBe(smile)
  }

  expect(seen).toBe(0)
  expect(covers()).toBe(1)
  expect(outlines()).toEqual([])
  expect(mouth()).toBe(smile)
})

describe('correcting', () => {
  test('sends the plow to the cell, and it returns', () => {
    enter(5, 2000)
    enter(4)
    expect(outlines()).toEqual([])
    expect(covers()).toBe(1)

    run(900)
    expect(plowY()).toBeLessThan(cellCenter(2).y + 50)
    run(3000)
    expect(covers()).toBe(0)
    expect(plowY()).toBeGreaterThan(1290)
  })

  test('several corrections are cleared in order', () => {
    enter(5, 100)
    select(3)
    enter(3, 2000)
    undo()
    undo()

    const seen: number[] = []
    for (let second = 0; second < 7; second++) {
      run(1000)
      if (seen.at(-1) !== covers()) seen.push(covers())
    }
    expect(seen).toEqual([2, 1, 0])
  })

  test.each([0, 100, 300, 430, 500, 700, 900, 1500])(
    'after %i ms leaves no snowball, outline or snow behind',
    (ms) => {
      enter(5, ms)
      undo()
      expect(balls()).toBe(0)
      expect(outlines()).toEqual([])
      const hits = popDigit.mock.calls.length

      run(5000)
      expect(covers()).toBe(0)
      expect(balls()).toBe(0)
      expect(popDigit).toHaveBeenCalledTimes(hits)
    },
  )

  test('making the mistake again before the plow leaves keeps the snow', () => {
    enter(5, 100)
    select(3)
    enter(3, 2000)
    undo()
    undo()
    act({ type: 'redo' })
    // The plow is on its way to cell 3. Cell 2 was still waiting.
    expect(covers()).toBe(2)

    run(8000)
    expect(covers()).toBe(1)
  })
})

test('one mistake replaced by another keeps the snow and throws again', () => {
  enter(5, 2000)
  enter(3, 2000)

  expect(covers()).toBe(1)
  expect(outlines()).toEqual([center(1)])
  expect(poppedCells()).toEqual([0, 1])
})

test('the outline follows when the clash moves to another cell', () => {
  // 4 is right in cell 2. In cell 3 it clashes with that one, and with the 4 in cell 66.
  enter(4)
  select(3)
  enter(4, 2000)
  expect(outlines()).toEqual([center(2)])

  select(2)
  act({ type: 'erase' })

  expect(outlines()).toEqual([center(66)])
  expect(covers()).toBe(1)
})

test('a new game clears everything at once, and the plow drives home', () => {
  enter(5, 2000)
  select(3)
  enter(3, 100)
  undo(700)
  expect(plowY()).toBeLessThan(1250)
  const before = plowY()

  scene.handle({ type: 'gameStarted', mistakes: new Map(), boxes: 0 })
  expect([covers(), balls(), outlines().length]).toEqual([0, 0, 0])
  run(16)
  expect(Math.abs(plowY() - before)).toBeLessThan(40)
  // Finishing the old job would take twice as long.
  run(700)
  expect(plowY()).toBeGreaterThan(1290)
})

test('a restored game shows its mistakes without replaying them', () => {
  const played = reduce(game, { type: 'enter', digit: 5 })
  for (const event of eventsBetween(null, played)) scene.handle(event)

  expect(covers()).toBe(1)
  expect(outlines()).toEqual([center(0)])
  run(2000)
  expect(popDigit).not.toHaveBeenCalled()
})

describe('when calm', () => {
  test('mistakes and corrections appear in their final state at once', () => {
    open(true)
    enter(5)
    expect([covers(), balls(), outlines()]).toEqual([1, 0, [center(0)]])

    undo()
    expect([covers(), balls(), outlines()]).toEqual([0, 0, []])
  })

  test('turning it on finishes whatever is happening', () => {
    enter(5, 500)
    select(3)
    enter(3, 1500)
    undo(300)
    enter(3, 100)

    scene.setCalm(true)

    expect([covers(), balls()]).toEqual([2, 0])
    expect(outlines()).toEqual([center(0), center(1)])
    scene.advance(16)
    expect(plowY()).toBeGreaterThan(1290)
  })
})

test('whatever the player does and whenever, the scene ends up matching the board', async () => {
  const action = fc.oneof(
    fc.record({
      type: fc.constant('select' as const),
      cell: fc.constantFrom(2, 3, 5, 11, 12, 20, 80, 78),
    }),
    fc.record({ type: fc.constant('enter' as const), digit: fc.constantFrom(...DIGITS) }),
    fc.record({ type: fc.constantFrom('erase' as const, 'undo' as const, 'redo' as const) }),
  )
  const moves = fc.array(fc.tuple(action, fc.integer({ min: 0, max: 900 })), { maxLength: 25 })

  await fc.assert(
    fc.property(moves, fc.option(fc.nat(24)), (steps, calmAt) => {
      open()
      steps.forEach(([step, ms], index) => {
        if (index === calmAt) scene.setCalm(true)
        act(step, ms)
      })
      const mistakes = mistakesOf(game)
      // Long enough for the plow to do every job, then a little more to catch stragglers.
      for (let ms = 0; ms < 70_000 && covers() !== mistakes.size; ms += 50) scene.advance(50)
      for (let ms = 0; ms < 4000; ms += 50) scene.advance(50)

      const clashes = [...mistakes.values()].flatMap((mistake) =>
        mistake.kind === 'conflict' ? [center(mistake.cell)] : [],
      )
      expect(covers()).toBe(mistakes.size)
      expect(outlines()).toEqual(clashes.sort())
      expect(balls()).toBe(0)
      expect(plowY()).toBeGreaterThan(1290)
    }),
    { numRuns: 40 },
  )
}, 30_000)

test('each hit and each sweep is reported once, and never when calm', () => {
  enter(5, 2000)
  expect(onImpact).toHaveBeenCalledTimes(1)
  expect(onSweep).not.toHaveBeenCalled()
  undo(3000)
  expect(onSweep).toHaveBeenCalledTimes(1)

  open(true)
  enter(5, 2000)
  undo(3000)
  expect(onImpact).not.toHaveBeenCalled()
  expect(onSweep).not.toHaveBeenCalled()
})
