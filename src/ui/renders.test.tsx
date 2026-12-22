import { act, render } from '@testing-library/react'
import { Profiler } from 'react'
import { beforeEach, expect, test } from 'vitest'
import type { Digit } from '../engine/board.ts'
import { generatePuzzle } from '../engine/generator.ts'
import { type Action, createGame } from '../game/game.ts'
import { createGameStore, type GameStore } from '../game/store.ts'
import { createSettingsStore, defaultSettings } from '../settings/settings.ts'
import { Cell } from './Cell.tsx'
import { GameStoreContext } from './useGame.ts'
import { SettingsContext } from './useSettings.ts'

const PUZZLE = generatePuzzle(2026, 'easy')
const CELLS = PUZZLE.puzzle.map((_, cell) => cell)
let store: GameStore
let rendered: number[]

beforeEach(() => {
  rendered = []
  const never = () => new Promise<never>(() => {})
  store = createGameStore(createGame(PUZZLE), { take: never, takeDaily: never })
  render(
    <SettingsContext value={createSettingsStore(defaultSettings(['en']))}>
      <GameStoreContext value={store}>
        {CELLS.map((cell) => (
          <Profiler key={cell} id={String(cell)} onRender={(id) => rendered.push(Number(id))}>
            <Cell cell={cell} />
          </Profiler>
        ))}
      </GameStoreContext>
    </SettingsContext>,
  )
})

const rendersOf = (action: Action) => {
  rendered = []
  act(() => {
    store.getState().dispatch(action)
  })
  return rendered.toSorted((a, b) => a - b)
}

test('a digit renders its own cell and the ones that light up with it, not the board', () => {
  const cell = PUZZLE.puzzle.indexOf(0)
  const digit = PUZZLE.solution[cell] as Digit
  rendersOf({ type: 'select', cell })
  const same = CELLS.filter((other) => PUZZLE.puzzle[other] === digit)

  expect(rendersOf({ type: 'enter', digit })).toEqual([cell, ...same].toSorted((a, b) => a - b))
})

test('a note renders one cell', () => {
  const cell = PUZZLE.puzzle.indexOf(0)
  rendersOf({ type: 'select', cell })
  expect(rendersOf({ type: 'toggleNoteMode' })).toEqual([])
  expect(rendersOf({ type: 'enter', digit: 1 })).toEqual([cell])
})
