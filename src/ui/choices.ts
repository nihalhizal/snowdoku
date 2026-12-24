import type { Difficulty } from '../engine/difficulty.ts'
import type { GameState } from '../game/game.ts'
import type { Messages } from '../i18n/messages.ts'

/** The kinds of games a player can start. */
export type Choice = Difficulty | 'daily'

export const CHOICES: readonly Choice[] = ['easy', 'medium', 'hard', 'daily']

export const choiceOf = (game: GameState): Choice => (game.daily ? 'daily' : game.puzzle.difficulty)

export const choiceName = (choice: Choice, text: Messages) =>
  choice === 'daily' ? text.daily : text.difficulty[choice]
