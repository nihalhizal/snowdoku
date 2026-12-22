import { describe, expect, test } from 'vitest'
import { at } from '../engine/at.ts'
import { type Digit, UNITS } from '../engine/board.ts'
import { generatePuzzle } from '../engine/generator.ts'
import { nextDigit } from '../engine/nextDigit.ts'
import { type Action, createGame, type GameState, reduce } from './game.ts'
import { hintedCells } from './hint.ts'
import { parseGame, serializeGame } from './persistence.ts'

const hint: Action = { type: 'hint' }
const play = (game: GameState, ...actions: Action[]) => actions.reduce(reduce, game)
const start = createGame(generatePuzzle(2026, 'easy'))

/** Enters right digits until the next one takes more than one step to find. */
function longPath(): GameState {
  for (let seed = 1; seed < 50; seed++) {
    let game = createGame(generatePuzzle(seed, 'hard'))
    for (;;) {
      const steps = nextDigit(game.values)
      if (steps.length > 1) return game
      const placement = steps[0]?.placement
      if (!placement) break
      const { cell, digit } = placement
      game = play(game, { type: 'select', cell }, { type: 'enter', digit })
    }
  }
  throw new Error('No puzzle needs a longer path')
}

describe('a hint', () => {
  test('first marks a row, column or box, then the cell inside it', () => {
    const pointed = play(start, hint)
    const area = hintedCells(pointed.hint)
    expect(UNITS.map((unit) => unit.cells)).toContainEqual(area)
    expect(pointed.selected).toBe(start.selected)

    const explained = play(pointed, hint)
    expect(hintedCells(explained.hint)).toEqual([explained.selected])
    expect(area).toContain(explained.selected)
  })

  test('changes neither the board nor the undo history', () => {
    const { values, notes, past, future } = play(start, hint, hint, hint)
    expect({ values, notes, past, future }).toEqual({
      values: start.values,
      notes: start.notes,
      past: [],
      future: [],
    })
  })

  test('explains the eliminations a digit depends on, one by one', () => {
    const game = longPath()
    const count = nextDigit(game.values).length

    let current = game
    for (let index = 0; index < count; index++) {
      current = play(current, hint)
      expect(current.hint).toMatchObject({ index, explained: false })
      current = play(current, hint)
      expect(current.hint).toMatchObject({ index, explained: true })
    }
    expect(game.puzzle.puzzle[current.selected]).toBe(0)
    expect(play(current, hint).hint).toMatchObject({ index: 0, explained: false })
  })

  test('stays while the player takes notes, and ends with the next digit', () => {
    const explained = play(start, hint, hint)
    const noted = play(explained, { type: 'toggleNoteMode' }, { type: 'enter', digit: 1 })
    expect(noted.hint).toBe(explained.hint)
    expect(noted.notice).toEqual(explained.notice)

    const digit = at(start.puzzle.solution, explained.selected) as Digit
    expect(play(explained, { type: 'enter', digit }).hint).toBeNull()
  })

  test('waits until mistakes are fixed, and leads to one', () => {
    const cell = start.selected
    const wrong = (start.puzzle.solution[cell] === 1 ? 2 : 1) satisfies Digit
    const asked = play(start, { type: 'enter', digit: wrong }, { type: 'select', cell: 80 }, hint)

    expect(asked).toMatchObject({ selected: cell, hint: null, notice: { kind: 'mistakesFirst' } })
  })

  test('says so when no known technique helps', () => {
    const empty = start.values.map(() => 0 as const)
    const game = createGame({ ...start.puzzle, puzzle: empty })
    expect(play(game, hint)).toMatchObject({ hint: null, notice: { kind: 'noHint' } })
  })

  test('is not saved', () => {
    expect(parseGame(serializeGame(play(start, hint)))?.hint).toBeNull()
  })
})
