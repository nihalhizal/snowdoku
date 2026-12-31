import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { columnOf, rowOf } from '../src/engine/board.ts'
import { GAME, openSavedGame } from './savedGame.ts'

const EMPTY_CELLS = [...GAME.values.keys()].filter((cell) => GAME.values[cell] === 0)
const FIRST_EMPTY = GAME.selected

const cell = (page: Page, index: number) =>
  page.getByRole('gridcell', {
    name: `${String(rowOf(index) + 1)}. satır ${String(columnOf(index) + 1)}. sütun,`,
  })

test('a first visit starts a playable game', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('gridcell')).toHaveCount(81)
  await expect(page.getByRole('status')).toHaveText(/^Bir hücre seç ve sayı yaz/)
})

test('a game can be solved with the keyboard alone', async ({ page }) => {
  await openSavedGame(page)

  for (const index of EMPTY_CELLS) {
    await cell(page, index).focus()
    await page.keyboard.press(String(GAME.puzzle.solution[index]))
  }

  await expect(page.getByRole('status')).toContainText('Bulmaca bitti!')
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
  await page.getByRole('button', { name: 'Devam et' }).click()

  await expect(cell(page, FIRST_EMPTY)).toHaveText(digit)
  await page.getByRole('button', { name: 'Geri al' }).click()
  await expect(cell(page, FIRST_EMPTY)).toHaveText('')
})

test('after a reload the time waits until the player goes on', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await openSavedGame(page)
  await page.keyboard.press(String(GAME.puzzle.solution[FIRST_EMPTY]))
  const time = page.getByRole('timer')
  await expect(time).toHaveText('0:03')

  await page.reload()
  const dialog = page.getByRole('dialog', { name: 'Oyun durakladı' })
  await expect(dialog).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Devam et' })).toBeFocused()
  // Opacity would make axe compare colors in the middle of the animation.
  await dialog.evaluate((element) =>
    Promise.all(element.getAnimations({ subtree: true }).map(({ finished }) => finished)),
  )
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  const waiting = await time.textContent()
  await page.waitForTimeout(1500)
  await expect(time).toHaveText(waiting ?? '')

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(time).not.toHaveText(waiting ?? '')
})

test('a puzzle without moves starts its time again after a reload', async ({ page }) => {
  await openSavedGame(page)
  const time = page.getByRole('timer')
  await expect(time).toHaveText('0:03')

  await page.reload()
  await expect(time).toHaveText(/0:0[01]/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('leaving the tab pauses the game and gives the focus back', async ({ page }) => {
  await openSavedGame(page)
  await cell(page, FIRST_EMPTY).focus()
  await page.keyboard.press(String(GAME.puzzle.solution[FIRST_EMPTY]))

  // Playwright keeps every page visible, so the page is told that it is hidden.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Reflect.deleteProperty(document, 'hidden')
  })

  await page.getByRole('button', { name: 'Devam et' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(cell(page, FIRST_EMPTY)).toBeFocused()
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
    for (const name of [/^1,/, /^9,/, 'Sil', 'Not', 'Geri al', 'İpucu']) {
      await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  })
}

for (const [width, height] of [
  [1512, 861],
  [1280, 560],
  [768, 1024],
  [390, 844],
] as const) {
  test(`nothing scrolls at ${String(width)}x${String(height)}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openSavedGame(page)
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
    expect(await overflow()).toBe(0)

    // Neither the longest message nor the question before a new game changes that.
    await page.keyboard.press(String((GAME.puzzle.solution[FIRST_EMPTY] ?? 0) === 1 ? 2 : 1))
    expect(await overflow()).toBe(0)
    await page.getByRole('button', { name: 'Zor' }).click()
    await expect(page.getByRole('button', { name: 'Yeni oyun: Zor' })).toBeVisible()
    expect(await overflow()).toBe(0)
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
  await expect(page.getByRole('button', { name: 'Oyuna devam et' })).toBeFocused()
  const dialog = page.getByRole('dialog', { name: 'Bu oyun bitsin mi?' })
  // Opacity would make axe compare colors in the middle of the animation.
  await dialog.evaluate((element) =>
    Promise.all(element.getAnimations({ subtree: true }).map(({ finished }) => finished)),
  )
  expect(await violations()).toEqual([])

  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Zor' })).toBeFocused()
})

test('after three mistakes the game is over, even after a reload', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await openSavedGame(page)
  const right = GAME.puzzle.solution[FIRST_EMPTY]
  for (const digit of [1, 2, 3, 4].filter((item) => item !== right).slice(0, 3)) {
    await page.keyboard.press(String(digit))
  }
  await expect(page.locator('.lives [data-lost="true"]')).toHaveCount(3)
  const dialog = page.getByRole('dialog', { name: 'Hakların bitti' })
  await expect(dialog).toContainText(/Süren0:\d\d/)
  for (let press = 0; press < 3; press++) await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  // Opacity would make axe compare colors in the middle of the animation.
  await dialog.evaluate((element) =>
    Promise.all(element.getAnimations({ subtree: true }).map(({ finished }) => finished)),
  )
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  await page.reload()
  await page.getByRole('button', { name: 'Baştan başla' }).click()
  await expect(cell(page, FIRST_EMPTY)).toHaveText('')
  await expect(page.locator('.lives [data-lost="true"]')).toHaveCount(0)
  await expect(page.locator('.snow-cover')).toHaveCount(0)
})
