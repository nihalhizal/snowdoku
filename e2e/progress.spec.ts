import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { GAME, openSavedGame } from './savedGame.ts'

const { puzzle, solution } = GAME.puzzle
const EMPTY = puzzle.flatMap((value, cell) => (value === 0 ? [cell] : []))
const BOX_ONE = [0, 1, 2, 9, 10, 11, 18, 19, 20]

async function fill(page: Page, cells: readonly number[]) {
  for (const cell of cells) {
    await page.locator(`#cell-${String(cell)}`).click()
    await page.keyboard.press(String(solution[cell]))
  }
}
const gifts = (page: Page) => page.locator('[data-part^="gift-"][visibility="visible"]')

test('a completed box earns the snowman his scarf', async ({ page }) => {
  await openSavedGame(page)
  await expect(gifts(page)).toHaveCount(0)

  await fill(
    page,
    EMPTY.filter((cell) => BOX_ONE.includes(cell)),
  )

  await expect(page.getByRole('status')).toHaveText('Kutu bitti! Kardan adam atkısını kazandı.')
  await expect(gifts(page)).toHaveCount(1)
})

test('solving the puzzle brings a friend, who is still there after a reload', async ({ page }) => {
  await openSavedGame(page)
  await fill(page, EMPTY)

  await expect(page.getByRole('status')).toContainText('Bulmaca bitti!')
  await expect(page.locator('.friend')).toHaveAttribute('visibility', 'visible')
  await expect(page.locator('.cabin-light').first()).toHaveAttribute('opacity', '1.00')
  await expect(page.getByRole('button', { name: 'İpucu' })).toBeDisabled()

  const dialog = page.getByRole('dialog', { name: 'Tebrikler!' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText(/Süren0:\d\d/)
  // Opacity would make axe compare colors in the middle of the animation.
  await dialog.evaluate((element) =>
    Promise.all(element.getAnimations({ subtree: true }).map(({ finished }) => finished)),
  )
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  await page.reload()
  await expect(dialog).toBeHidden()
  await expect(page.locator('.friend')).toHaveAttribute('visibility', 'visible')
  await expect(gifts(page)).toHaveCount(8)
})

test('a hint leads to a cell, step by step, and fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await openSavedGame(page)
  const button = page.getByRole('button', { name: 'İpucu' })
  const place = () => button.boundingBox()
  const before = await place()

  await button.click()
  await expect(page.locator('[data-hinted]')).toHaveCount(9)
  expect(await place()).toEqual(before)

  await button.click()
  await expect(page.locator('[data-hinted]')).toHaveCount(1)
  await expect(page.locator('[data-hinted]')).toHaveAttribute('aria-selected', 'true')
  expect(await place()).toEqual(before)

  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('the next game starts from the congratulations', async ({ page }) => {
  await openSavedGame(page)
  await fill(page, EMPTY)

  await page.getByRole('dialog').getByRole('button', { name: 'Orta' }).click()

  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('status')).toHaveText('Yeni bulmaca hazır. İyi oyunlar!')
  await expect(page.getByRole('timer')).toHaveText(/^0:0/)
  await expect(page.locator('.friend')).toHaveAttribute('visibility', 'hidden')
})
