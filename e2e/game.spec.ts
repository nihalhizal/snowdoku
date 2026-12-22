import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { columnOf, rowOf } from '../src/engine/board.ts'
import { generatePuzzle } from '../src/engine/generator.ts'
import { createGame } from '../src/game/game.ts'
import { serializeGame } from '../src/game/persistence.ts'

const GAME = createGame(generatePuzzle(2026, 'easy'))
const EMPTY_CELLS = [...GAME.values.keys()].filter((cell) => GAME.values[cell] === 0)
const FIRST_EMPTY = GAME.selected

const cell = (page: Page, index: number) =>
  page.getByRole('gridcell', {
    name: `${String(rowOf(index) + 1)}. satır ${String(columnOf(index) + 1)}. sütun,`,
  })

/** Opens the app with a known game, as if it had been saved earlier. */
async function openSavedGame(page: Page) {
  await page.goto('/')
  await page.evaluate((save) => {
    localStorage.setItem('snowdoku:game', save)
  }, serializeGame(GAME))
  await page.reload()
}

test('a first visit starts a playable game', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('gridcell')).toHaveCount(81)
  await expect(page.getByRole('status')).toHaveText('Bir hücre seç ve sayı yaz.')
})

test('a game can be solved with the keyboard alone', async ({ page }) => {
  await openSavedGame(page)

  for (const index of EMPTY_CELLS) {
    await cell(page, index).focus()
    await page.keyboard.press(String(GAME.puzzle.solution[index]))
  }

  await expect(page.getByRole('status')).toHaveText('Bulmaca bitti!')
})

test('the board has one tab stop, and arrows move inside it', async ({ page }) => {
  await openSavedGame(page)

  await page.keyboard.press('Tab')
  await expect(cell(page, FIRST_EMPTY)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(cell(page, FIRST_EMPTY + 9)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: /^1,/ })).toBeFocused()
})

test('the game and its history survive a reload', async ({ page }) => {
  await openSavedGame(page)
  const digit = String(GAME.puzzle.solution[FIRST_EMPTY])
  await page.keyboard.press(digit)

  await page.reload()

  await expect(cell(page, FIRST_EMPTY)).toHaveText(digit)
  await page.getByRole('button', { name: 'Geri al' }).click()
  await expect(cell(page, FIRST_EMPTY)).toHaveText('')
})

test('a hard puzzle comes from the worker', async ({ page }) => {
  await openSavedGame(page)
  await expect.poll(() => page.workers().length).toBe(1)
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))

  await page.getByRole('button', { name: 'Zor' }).click()

  await expect(page.getByRole('status')).toHaveText('Yeni bulmaca hazır. İyi oyunlar!')
  await expect(page.getByRole('button', { name: 'Zor' })).toHaveAttribute('aria-pressed', 'true')
  expect(errors).toEqual([])
})

test('component styles win over the Tailwind reset', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('button', { name: /^1,/ })).toHaveCSS(
    'background-color',
    'rgb(27, 37, 96)',
  )
})

for (const [width, height] of [
  [360, 640],
  [360, 560],
  [390, 664],
] as const) {
  test(`the board, digits and tools fit in ${String(width)}x${String(height)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await openSavedGame(page)
    // The longest message must not push the buttons down.
    await page.keyboard.press(String((GAME.puzzle.solution[FIRST_EMPTY] ?? 0) === 1 ? 2 : 1))

    await expect(page.getByRole('grid')).toBeInViewport({ ratio: 1 })
    for (const name of [/^1,/, /^9,/, 'Sil', 'Not', 'Geri al', 'Yinele', 'İpucu']) {
      await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  })
}

test('has no accessibility violations that axe can detect', async ({ page }) => {
  await openSavedGame(page)
  const violations = async () => (await new AxeBuilder({ page }).analyze()).violations

  expect(await violations()).toEqual([])

  // With notes, a mistake, and the question about discarding the game.
  await page.keyboard.press('n')
  await page.keyboard.press('1')
  await page.keyboard.press('n')
  await cell(page, EMPTY_CELLS[1] ?? 0).focus()
  await page.keyboard.press(String(((GAME.puzzle.solution[EMPTY_CELLS[1] ?? 0] ?? 1) % 9) + 1))
  await page.getByRole('button', { name: 'Zor' }).click()
  await expect(page.getByRole('button', { name: 'Vazgeç' })).toBeFocused()
  expect(await violations()).toEqual([])
})
