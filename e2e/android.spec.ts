import { expect, type Page, test } from '@playwright/test'
import { GAME, openSavedGame } from './savedGame.ts'

// Chrome on Android, as far as Chromium can imitate it: screen, touch and user agent of a Pixel 7.

const SMALL_PHONE = { width: 360, height: 612 }
const { solution } = GAME.puzzle
const EMPTY = GAME.values.flatMap((value, cell) => (value === 0 ? [cell] : []))
const [FIRST = 0] = EMPTY

const cell = (page: Page, index: number) => page.locator(`#cell-${String(index)}`)
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true }).first()
const digit = (page: Page, value: number) => button(page, new RegExp(`^${String(value)},`))
const scrolled = (page: Page) => page.evaluate(() => window.scrollY)

/** Taps a digit that is wrong in this cell. */
async function tapWrong(page: Page, index: number) {
  await cell(page, index).tap()
  await digit(page, ((solution[index] ?? 0) % 9) + 1).tap()
}

test('a whole game can be played with a finger', async ({ page }) => {
  test.slow()
  const errors: string[] = []
  page.on('pageerror', ({ message }) => errors.push(message))
  await openSavedGame(page)

  for (const index of EMPTY) {
    await cell(page, index).tap()
    await digit(page, solution[index] ?? 0).tap()
  }

  await expect(page.getByRole('dialog', { name: 'Tebrikler!' })).toBeVisible()
  await button(page, 'Tahtaya bak').tap()
  for (const name of ['Sil', 'Not', 'Geri al', 'İpucu']) {
    await expect(button(page, name)).toBeDisabled()
  }
  expect(errors).toEqual([])
})

test('a new game starts with the board in sight on a small phone', async ({ page }) => {
  await page.setViewportSize(SMALL_PHONE)
  await openSavedGame(page)

  await button(page, 'Zor').tap()
  await expect(page.getByRole('status')).toHaveText('Yeni bulmaca hazır. İyi oyunlar!')
  expect(await scrolled(page)).toBe(0)
})

test('starting over leaves no snow and scrolls back to the board', async ({ page }) => {
  await page.setViewportSize(SMALL_PHONE)
  await openSavedGame(page)
  await tapWrong(page, FIRST)
  await expect(page.locator('.snow-cover')).toHaveCount(1)

  await button(page, 'Kolay').tap()
  await button(page, 'Aynı bulmacaya baştan başla').tap()

  await expect(page.getByRole('status')).toHaveText('Yeni bulmaca hazır. İyi oyunlar!')
  await expect(page.locator('.snow-cover')).toHaveCount(0, { timeout: 500 })
  expect(await scrolled(page)).toBe(0)
})

test('turning the phone keeps the game, even while a snowball is in the air', async ({ page }) => {
  await openSavedGame(page)
  await tapWrong(page, FIRST)
  await page.setViewportSize({ width: 839, height: 360 })
  await expect(cell(page, FIRST)).not.toHaveText('')
  await page.setViewportSize({ width: 412, height: 839 })

  await expect(page.locator('.snow-cover')).toHaveCount(1)
  await expect(page.getByRole('grid')).toBeInViewport({ ratio: 1 })
})

test('a game survives when Android closes the page in the background', async ({
  page,
  context,
}) => {
  await openSavedGame(page)
  await cell(page, FIRST).tap()
  await digit(page, solution[FIRST] ?? 0).tap()
  await page.close()

  const again = await context.newPage()
  await again.goto('/')
  await expect(cell(again, FIRST)).toHaveText(String(solution[FIRST]))
})

test('the back gesture closes a card, but not the one after the last life', async ({ page }) => {
  // Chrome on Android sends the back gesture to an open dialog, like Escape.
  await openSavedGame(page)
  await tapWrong(page, FIRST)
  await button(page, 'Zor').tap()
  await expect(page.getByRole('dialog', { name: 'Bu oyun bitsin mi?' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  for (const index of EMPTY.slice(1, 3)) await tapWrong(page, index)
  const lost = page.getByRole('dialog', { name: 'Hakların bitti' })
  await expect(lost).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(lost).toBeVisible()
})

test('fast taps do not zoom, and long presses do not select text', async ({ page }) => {
  await openSavedGame(page)
  for (const target of [cell(page, FIRST), digit(page, 1), button(page, 'Sil')]) {
    const style = await target.evaluate((element) => {
      const { touchAction, userSelect } = getComputedStyle(element)
      return { touchAction, userSelect }
    })
    // With a pen, the board must not scroll either.
    expect(['manipulation', 'none']).toContain(style.touchAction)
    expect(style.userSelect).toBe('none')
  }
})

test('the settings can always be closed, and leave out the keyboard', async ({ page }) => {
  // Too low for all settings, so that they scroll.
  await page.setViewportSize({ width: 360, height: 480 })
  await page.goto('/')
  await button(page, 'Ayarlar').tap()

  await expect(button(page, 'Kapat')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('switch', { name: 'Titreşim' })).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Klavye kısayolları her yerde' })).toBeHidden()

  await button(page, 'Kapat').tap()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('the question about a new game puts the choice that loses nothing first', async ({ page }) => {
  await openSavedGame(page)
  await tapWrong(page, FIRST)
  await button(page, 'Kolay').tap()

  const choices = page.getByRole('dialog').getByRole('button')
  await expect(choices).toHaveText([
    'Oyuna devam et',
    'Yeni oyun: Kolay',
    'Aynı bulmacaya baştan başla',
  ])
  await expect(choices.first()).toHaveClass(/button-primary/)
  await expect(page.locator('dialog[open] .button-primary')).toHaveCount(1)
})

for (const [width, height] of [
  [712, 1138],
  [768, 1024],
  [600, 960],
] as const) {
  test(`a ${String(width)} x ${String(height)} tablet has large buttons and fits`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await openSavedGame(page)

    await expect(button(page, 'Not')).toHaveCSS('font-size', '18px')
    await expect(button(page, 'Ayarlar')).toBeInViewport({ ratio: 1 })
    const { scrollHeight, scrollWidth } = await page.evaluate(() => {
      const { scrollHeight, scrollWidth } = document.documentElement
      return { scrollHeight, scrollWidth }
    })
    expect([scrollWidth, scrollHeight]).toEqual([width, height])

    // A tablet can have a keyboard.
    await button(page, 'Ayarlar').tap()
    await expect(page.getByRole('switch', { name: 'Klavye kısayolları her yerde' })).toBeVisible()
  })
}
