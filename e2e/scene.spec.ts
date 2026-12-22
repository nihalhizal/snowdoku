import { expect, test } from '@playwright/test'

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
