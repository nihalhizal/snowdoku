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
  await page.getByRole('button', { name: 'Zor' }).click()
  await expect(page.getByRole('status')).toHaveText('Yeni bulmaca hazır. İyi oyunlar!')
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

test('sound is on from the first touch, and can be turned off', async ({ page }) => {
  await page.addInitScript(() => {
    const started: string[] = []
    Object.assign(window, { started })
    window.AudioContext = class extends AudioContext {
      override createOscillator() {
        started.push(`tone ${this.state}`)
        return super.createOscillator()
      }
      override createBufferSource() {
        started.push(`noise ${this.state}`)
        return super.createBufferSource()
      }
    }
  })
  const started = () =>
    page.evaluate(() => [...(window as unknown as { started: string[] }).started])
  await openSavedGame(page)
  const digit = String(
    PEERS[GAME.selected]?.map((peer) => GAME.values[peer]).find((value) => value !== 0),
  )

  const heardAfter = async (action: () => Promise<void>) => {
    const before = (await started()).length
    await action()
    return (await started()).slice(before)
  }
  const touch = (selector: string) => () => page.locator(selector).click({ force: true })
  const toggle = () => page.getByRole('switch', { name: 'Ses' }).click()
  const clash = async () => {
    await page.keyboard.press(digit)
    await expect(page.locator('.clash')).toHaveCount(1)
  }

  // Snow and two bells with an overtone each, from the very first touch. The browser may need a
  // moment before it really plays.
  expect(await heardAfter(touch('.snowman'))).toHaveLength(5)
  // Eleven notes with an overtone each, and eight shakes of the sleigh bells.
  expect(await heardAfter(touch('.cabin'))).toHaveLength(30)
  expect(await heardAfter(touch('.plow'))).toEqual(['noise running'])
  expect(await heardAfter(clash)).toEqual(['noise running'])
  await page.keyboard.press('Backspace')
  // Otherwise the plow could be heard after the sound is off.
  await expect(page.locator('.snow-cover')).toHaveCount(0)

  await openSettings(page)
  expect(await heardAfter(toggle)).toEqual([])
  await page.keyboard.press('Escape')
  expect(await heardAfter(touch('.snowman'))).toEqual([])
  expect(await heardAfter(touch('.cabin'))).toEqual([])
  expect(await heardAfter(clash)).toEqual([])

  await openSettings(page)
  // Turning it on plays one bell: the note and its overtone.
  expect(await heardAfter(toggle)).toHaveLength(2)
})

test('high contrast modes still show the selection, pressed buttons and switches', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await openSavedGame(page)
  const background = (selector: string, pseudo?: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((element, part) => getComputedStyle(element, part).backgroundColor, pseudo)

  expect(await background('[data-highlight="selected"]', '::before')).not.toBe(
    await background('[data-highlight="peer"]', '::before'),
  )
  expect(await background('.levels [aria-pressed="true"]')).not.toBe(
    await background('.levels [aria-pressed="false"]'),
  )
  await openSettings(page)
  expect(await background('[role="switch"]:checked')).not.toBe(
    await background('[role="switch"]:not(:checked)'),
  )
})

test('the security policy of the live site blocks nothing the game needs', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("default-src 'self'")

  await page.getByRole('button', { name: 'Zor' }).click()
  await expect(page.getByRole('status')).toHaveText('Yeni bulmaca hazır. İyi oyunlar!')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    await document.fonts.ready
  })
  expect(await page.evaluate(() => document.fonts.check('16px "Nunito Variable"'))).toBe(true)
  await openSettings(page)
  await page.getByRole('switch', { name: 'Ses' }).click()
  await page.getByRole('switch', { name: 'Ses' }).click()
  expect(errors).toEqual([])
})

test('the page background continues the sky into the status bar of Safari', async ({ page }) => {
  await page.goto('/')
  const [background, themeColor] = await page.evaluate(() => {
    const probe = document.createElement('i')
    probe.style.color =
      document.querySelector<HTMLMetaElement>('[name="theme-color"]')?.content ?? ''
    document.body.append(probe)
    return [getComputedStyle(document.body).backgroundColor, getComputedStyle(probe).color]
  })
  expect(background).toBe(themeColor)
})
