import { expect, test } from 'vitest'
import { generatePuzzle, type Puzzle } from '../engine/generator.ts'
import { createGame, reduce } from './game.ts'
import { createGameStore } from './store.ts'

/** A source whose puzzles arrive only when the test says so. */
function manualSource() {
  const waiting: ((puzzle: Puzzle) => void)[] = []
  return {
    take: () => new Promise<Puzzle>((resolve) => waiting.push(resolve)),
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

test('a new game keeps the setting about wrong digits', async () => {
  const source = manualSource()
  const store = createGameStore(createGame(first, { revealsWrong: false }), source)

  const started = store.getState().newGame('medium')
  await source.deliver(0, second)
  await started

  expect(store.getState().game).toMatchObject({ puzzle: second, revealsWrong: false })
})

test('only a game in progress can be paused, and a new game is not', async () => {
  const source = manualSource()
  const store = createGameStore(createGame(first), source)
  const { dispatch, pause, resume, newGame } = store.getState()

  pause()
  expect(store.getState().paused).toBe(false)

  dispatch({ type: 'enter', digit: 1 })
  pause()
  expect(store.getState().paused).toBe(true)
  resume()
  expect(store.getState().paused).toBe(false)

  const started = newGame('easy')
  pause()
  await source.deliver(0, second)
  await started
  expect(store.getState().paused).toBe(false)
})

test('a game that was left starts paused, unless it is over', () => {
  const played = reduce(createGame(first), { type: 'enter', digit: 1 })

  expect(createGameStore(played, manualSource()).getState().paused).toBe(true)
  expect(createGameStore({ ...played, lives: 0 }, manualSource()).getState().paused).toBe(false)
})
