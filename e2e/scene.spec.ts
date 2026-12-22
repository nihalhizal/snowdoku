import { expect, test } from '@playwright/test'
import { PEERS } from '../src/engine/board.ts'
import { GAME, openSavedGame } from './savedGame.ts'

/** A digit that is already in the row, column or box of the selected cell. */
const CLASHING = String(
  PEERS[GAME.selected]?.map((peer) => GAME.values[peer]).find((digit) => digit !== 0),
)

test('the scene does not get in the way of the board', async ({ page }) => {
  await page.goto('/')

  // The first and last rows touch the snow, the snowman and the plow.
  for (const name of [/^1\. satır 7\./, /^9\. satır 3\./]) {
    const cell = page.getByRole('gridcell', { name })
    await cell.click()
    await expect(cell).toHaveAttribute('aria-selected', 'true')
  }
})

test('the snowman is happy when touched', async ({ page }) => {
  await page.goto('/')
  const mouth = page.locator('[data-part="mouth"]')
  const smile = await mouth.getAttribute('d')

  await page.locator('.snowman').click()

  await expect(mouth).not.toHaveAttribute('d', smile ?? '')
  await expect(mouth).toHaveAttribute('d', smile ?? '')
})

test('nothing moves when the player prefers reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.waitForTimeout(300)

  const before = await page.screenshot()
  await page.waitForTimeout(1000)

  expect(before.equals(await page.screenshot())).toBe(true)
})

test.describe('a mistake', () => {
  test.beforeEach(async ({ page }) => {
    await openSavedGame(page)
  })

  test('is covered, explained and hit, and the plow clears it', async ({ page }) => {
    await page.keyboard.press(CLASHING)

    // The words do not wait for the snowball.
    await expect(page.getByRole('status')).toHaveText(/zaten . var/)
    await expect(page.locator('.snow-cover')).toHaveCount(1)
    await expect(page.locator('.clash')).toHaveCount(1)

    await page.keyboard.press('Backspace')
    await expect(page.getByRole('status')).toHaveText('Silindi. Araç karı temizliyor.')
    await expect(page.locator('.clash')).toHaveCount(0)
    await expect(page.locator('.snow-cover')).toHaveCount(0)
  })

  test('can be corrected while the snowball is in the air', async ({ page }) => {
    await page.keyboard.press(CLASHING)
    await expect(page.locator('.snowball')).toHaveCount(1)

    await page.keyboard.press('Backspace')

    await expect(page.locator('.snowball')).toHaveCount(0)
    await expect(page.locator('.snow-cover')).toHaveCount(0)
    await expect(page.locator('.clash')).toHaveCount(0)
  })

  test('shows the same without movement', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.keyboard.press(CLASHING)

    await expect(page.locator('.snow-cover')).toHaveCount(1)
    await expect(page.locator('.clash')).toHaveCount(1)
    await expect(page.getByRole('status')).toHaveText(/zaten . var/)
  })
})
