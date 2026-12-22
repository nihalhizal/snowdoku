import { expect, type Locator, type Page, test } from '@playwright/test'
import { PEERS } from '../src/engine/board.ts'
import { GAME, openSavedGame } from './savedGame.ts'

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
  return page.evaluate(
    async (source) => {
      const bitmap = await createImageBitmap(await (await fetch(source)).blob())
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
      if (!context) throw new Error('No canvas')
      context.drawImage(bitmap, 0, 0)
      const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height)
      const linear = (value = 0) =>
        value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4
      const light: number[] = []
      for (let i = 0; i < data.length; i += 4) {
        light.push(
          0.2126 * linear(data[i]) + 0.7152 * linear(data[i + 1]) + 0.0722 * linear(data[i + 2]),
        )
      }
      return (Math.max(...light) + 0.05) / (Math.min(...light) + 0.05)
    },
    `data:image/png;base64,${image.toString('base64')}`,
  )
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

test('the snowman is happy when touched', async ({ page }) => {
  await page.goto('/')
  const mouth = page.locator('[data-part="mouth"]')
  const smile = await mouth.getAttribute('d')

  // Playwright waits for things to stand still before it clicks, but he never stops breathing.
  await page.locator('.snowman').click({ force: true })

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
