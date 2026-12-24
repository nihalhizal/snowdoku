import { expect, type Locator, type Page, test } from '@playwright/test'
import { PEERS } from '../src/engine/board.ts'
import { GAME, openSavedGame } from './savedGame.ts'
import { contrast, luminances } from './pixels.ts'

/** A digit that is already in the row, column or box of the selected cell. */
const CLASHING = String(
  PEERS[GAME.selected]?.map((peer) => GAME.values[peer]).find((digit) => digit !== 0),
)

/** Contrast between the lightest and darkest pixel in the middle of the cell, as really drawn. */
async function contrastInMiddle(page: Page, cell: Locator) {
  const box = await cell.boundingBox()
  if (!box) throw new Error('The cell is not visible')
  const image = await page.screenshot({
    clip: {
      x: box.x + box.width * 0.3,
      y: box.y + box.height * 0.42,
      width: box.width * 0.4,
      height: box.height * 0.2,
    },
  })
  const light = await luminances(page, image)
  return contrast(Math.max(...light), Math.min(...light))
}

test('the scene does not get in the way of the board', async ({ page }) => {
  await page.goto('/')

  // The first and last rows touch the snow, the snowman and the plow.
  for (const name of [/^1\. satır 7\./, /^9\. satır 3\./]) {
    const cell = page.getByRole('gridcell', { name })
    await cell.click()
    await expect(cell).toHaveAttribute('aria-selected', 'true')
  }
})

// axe skips text on top of a drawing.
for (const [width, height] of [
  [1280, 860],
  [1920, 1080],
  [844, 390],
  [360, 640],
] as const) {
  test(`text on the landscape is readable at ${String(width)} x ${String(height)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSavedGame(page)

    for (const text of [page.getByRole('status'), page.locator('.progress')]) {
      const drawn = await luminances(page, await text.screenshot())
      const ink = Math.max(...drawn)
      await text.evaluate((element) => {
        element.style.color = 'transparent'
      })
      // What lies under the letters. The lowest few can come from a snowflake.
      const under = (await luminances(page, await text.screenshot()))
        .filter((light, i) => Math.abs(light - (drawn[i] ?? 0)) > 0.1)
        .map((light) => contrast(ink, light))
        .toSorted((a, b) => a - b)
      expect(under.length).toBeGreaterThan(100)
      expect(under[Math.floor(under.length * 0.05)]).toBeGreaterThan(4.5)
    }
  })
}

test('the snowman is happy when touched', async ({ page }) => {
  await page.goto('/')
  const mouth = page.locator('[data-part="mouth"]')
  const smile = await mouth.getAttribute('d')

  // Playwright waits for things to stand still before it clicks, but he never stops breathing.
  await page.locator('.snowman').click({ force: true })

  await expect(mouth).not.toHaveAttribute('d', smile ?? '')
  await expect(mouth).toHaveAttribute('d', smile ?? '')
})

test('the plow speeds up when touched, and leaves smoke behind', async ({ page }) => {
  await page.goto('/')
  const x = async () =>
    Number(
      /translate\(([\d.]+)/.exec(
        (await page.locator('.plow').getAttribute('transform')) ?? '',
      )?.[1],
    )
  const before = await x()

  await page.locator('.plow').click({ force: true })

  await expect(page.locator('circle[fill="#c9c6f7"][r]').nth(4)).toBeAttached()
  // On its own it needs almost two seconds for this.
  await expect.poll(x, { timeout: 1500 }).toBeGreaterThan(before + 100)
})

test('nothing moves when the player prefers reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.waitForTimeout(300)

  // The time is text that changes, not movement.
  await page.getByRole('timer').evaluate((element) => {
    element.style.visibility = 'hidden'
  })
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

  test('keeps its digit readable under the snow', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.keyboard.press(CLASHING)
    const cell = page.locator('.cell[aria-invalid="true"]')
    await expect(page.locator('.snow-cover')).toHaveCount(1)

    // Selected, and next to a selected cell that holds the same digit.
    for (const key of ['Shift', 'ArrowRight']) {
      await page.keyboard.press(key)
      expect(await contrastInMiddle(page, cell)).toBeGreaterThan(4.5)
    }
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
