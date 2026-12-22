import { expect, test, vi } from 'vitest'
import { generatePuzzle, type Puzzle } from '../engine/generator.ts'
import { createGame } from './game.ts'
import { createGameStore } from './store.ts'

/** A source whose puzzles arrive only when the test says so. */
function manualSource() {
  const waiting: ((puzzle: Puzzle) => void)[] = []
  return {
    take: () => new Promise<Puzzle>((resolve) => waiting.push(resolve)),
    takeDaily: () => new Promise<Puzzle>((resolve) => waiting.push(resolve)),
    deliver: async (index: number, puzzle: Puzzle) => {
      waiting[index]?.(puzzle)
      await Promise.resolve()
    },
  }
}

const first = generatePuzzle(1, 'easy')
const second = generatePuzzle(2, 'easy')
const third = generatePuzzle(3, 'easy')

test('dispatch applies an action', () => {
  const store = createGameStore(createGame(first), manualSource())

  store.getState().dispatch({ type: 'select', cell: 40 })

  expect(store.getState().game.selected).toBe(40)
})

test('keeps the current game until the new puzzle arrives', async () => {
  const source = manualSource()
  const store = createGameStore(createGame(first), source)

  const started = store.getState().newGame('easy')
  expect(store.getState()).toMatchObject({ preparing: true, game: { puzzle: first } })

  await source.deliver(0, second)
  await started
  expect(store.getState()).toMatchObject({
    preparing: false,
    game: { puzzle: second, past: [], notice: { kind: 'newGame' } },
  })
})

test('when several games are requested, only the last one starts', async () => {
  const source = manualSource()
  const store = createGameStore(createGame(first), source)

  const requests = [store.getState().newGame('hard'), store.getState().newGame('easy')]
  await source.deliver(1, third)
  await source.deliver(0, second)
  await Promise.all(requests)

  expect(store.getState()).toMatchObject({ preparing: false, game: { puzzle: third } })
})

test('remembers the date of a daily puzzle, and keeps the setting about wrong digits', async () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 22, 9) })
  const source = manualSource()
  const store = createGameStore(createGame(first, { revealsWrong: false }), source)

  const started = store.getState().newGame('daily')
  await source.deliver(0, second)
  await started
  vi.useRealTimers()

  expect(store.getState().game).toMatchObject({
    daily: '2026-12-22',
    revealsWrong: false,
    notice: { kind: 'dailyReady' },
  })
})
