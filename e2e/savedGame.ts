import type { Page } from '@playwright/test'
import { generatePuzzle } from '../src/engine/generator.ts'
import { createGame } from '../src/game/game.ts'
import { serializeGame } from '../src/game/persistence.ts'

export const GAME = createGame(generatePuzzle(2026, 'easy'))

/** Opens the app with a known game, as if it had been saved earlier. */
export async function openSavedGame(page: Page) {
  await page.goto('/')
  await page.evaluate((save) => {
    localStorage.setItem('snowdoku:game', save)
  }, serializeGame(GAME))
  await page.reload()
}
