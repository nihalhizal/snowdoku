import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { DIGITS, PEERS } from '../src/engine/board.ts'
import { GAME, openSavedGame } from './savedGame.ts'

/** A wrong digit that clashes with nothing. */
const HIDDEN = GAME.values
  .flatMap((value, cell) => (value === 0 ? DIGITS.map((digit) => ({ cell, digit })) : []))
  .find(
    ({ cell, digit }) =>
      GAME.puzzle.solution[cell] !== digit &&
      !PEERS[cell]?.some((peer) => GAME.values[peer] === digit),
  ) ?? { cell: -1, digit: 0 }

const openSettings = (page: Page) => page.getByRole('button', { name: 'Ayarlar' }).click()

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)

  await context.setOffline(true)
  await page.reload()

  await expect(page.getByRole('gridcell')).toHaveCount(81)
  // The worker that makes puzzles must be there too.
  await page.getByRole('button', { name: 'Günlük' }).click()
  await expect(page.getByRole('status')).toHaveText('Günün bulmacası hazır. İyi oyunlar!')
})

test('the browser finds everything it needs to install the app', async ({ page }) => {
  await page.goto('/')
  const client = await page.context().newCDPSession(page)
  const { installabilityErrors } = await client.send('Page.getInstallabilityErrors')
  // Playwright's browser contexts count as incognito windows.
  expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([])
})

test('settings survive a reload and are accessible', async ({ page }) => {
  await openSavedGame(page)
  await openSettings(page)
  await page.getByRole('switch', { name: 'Sahneyi sakinleştir' }).click()
  await page.getByRole('button', { name: 'English' }).click()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused()

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByRole('switch', { name: 'Calm the scene' })).toBeChecked()
})

test('a hidden wrong digit leaves no trace in the scene', async ({ page }) => {
  await openSavedGame(page)
  await openSettings(page)
  await page.getByRole('switch', { name: 'Yanlış sayıları göster' }).click()
  await page.keyboard.press('Escape')

  await page.locator(`#cell-${String(HIDDEN.cell)}`).click()
  await page.keyboard.press(String(HIDDEN.digit))

  await expect(page.locator('.cell[data-highlight="selected"]')).toHaveText(String(HIDDEN.digit))
  await expect(page.locator('.snow-cover')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText('')
})

test.describe('in English', () => {
  test.use({ locale: 'en-US' })

  test('a first visit follows the language of the browser', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('status')).toHaveText(/^Pick a cell/)
    await expect(page.getByRole('button', { name: 'Hint' })).toBeVisible()
  })
})
