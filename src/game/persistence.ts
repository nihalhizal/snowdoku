import { type Board, CELL_COUNT } from '../engine/board.ts'
import type { Difficulty } from '../engine/difficulty.ts'
import type { Puzzle } from '../engine/generator.ts'
import { type GameState, LIVES, type Snapshot } from './game.ts'

/** Increase this when the saved shape changes. Older saves are then ignored. */
const VERSION = 1
const KEY = 'snowdoku:game'

export function serializeGame(game: GameState): string {
  return JSON.stringify({
    version: VERSION,
    game: { ...game, notice: undefined, hint: undefined, revealsWrong: undefined },
  })
}

/** Returns null unless the text is a complete, valid save. */
export function parseGame(text: string | null): GameState | null {
  if (text === null) return null
  let saved: unknown
  try {
    saved = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRecord(saved) || saved.version !== VERSION || !isGame(saved.game)) return null
  return {
    ...saved.game,
    // Older saves do not have these fields.
    daily: saved.game.daily ?? null,
    seconds: saved.game.seconds ?? 0,
    lives: saved.game.lives ?? LIVES,
    revealsWrong: true,
    notice: { kind: 'welcome' },
    hint: null,
  }
}

/** Storage can be blocked or full. The game must stay playable without it. */
export function loadGame(): GameState | null {
  try {
    return parseGame(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

export function saveGame(game: GameState): void {
  try {
    localStorage.setItem(KEY, serializeGame(game))
  } catch {
    // Nothing useful to do: the game goes on, unsaved.
  }
}

type SavedGame = Omit<
  GameState,
  'notice' | 'hint' | 'revealsWrong' | 'daily' | 'seconds' | 'lives'
> & {
  daily?: string | null
  seconds?: number
  lives?: number
}

function isGame(value: unknown): value is SavedGame {
  if (!isRecord(value) || !isPuzzle(value.puzzle)) return false
  const { puzzle } = value.puzzle
  const keepsClues = (snapshot: unknown) =>
    isSnapshot(snapshot) &&
    puzzle.every((clue, cell) => clue === 0 || snapshot.values[cell] === clue)

  return (
    keepsClues(value) &&
    isIntegerIn(value.selected, 0, CELL_COUNT - 1) &&
    typeof value.noteMode === 'boolean' &&
    (value.daily === undefined || value.daily === null || typeof value.daily === 'string') &&
    (value.seconds === undefined || isIntegerIn(value.seconds, 0, Number.MAX_SAFE_INTEGER)) &&
    (value.lives === undefined || isIntegerIn(value.lives, 0, Number.MAX_SAFE_INTEGER)) &&
    Array.isArray(value.past) &&
    value.past.every(keepsClues) &&
    Array.isArray(value.future) &&
    value.future.every(keepsClues)
  )
}

function isPuzzle(value: unknown): value is Puzzle {
  if (!isRecord(value)) return false
  const { seed, difficulty, puzzle, solution } = value
  return (
    typeof seed === 'number' &&
    isDifficulty(difficulty) &&
    isBoard(puzzle) &&
    isBoard(solution) &&
    solution.every((digit, cell) => digit !== 0 && (puzzle[cell] === 0 || puzzle[cell] === digit))
  )
}

const isDifficulty = (value: unknown): value is Difficulty =>
  value === 'easy' || value === 'medium' || value === 'hard'

const isSnapshot = (value: unknown): value is Snapshot =>
  isRecord(value) && isBoard(value.values) && isCells(value.notes, 0b1111111110)

const isBoard = (value: unknown): value is Board => isCells(value, 9)

const isCells = (value: unknown, max: number) =>
  Array.isArray(value) &&
  value.length === CELL_COUNT &&
  value.every((item) => isIntegerIn(item, 0, max))

const isIntegerIn = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null
