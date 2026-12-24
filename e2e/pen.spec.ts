import { expect, type Page, test } from '@playwright/test'
import { GAME, openSavedGame } from './savedGame.ts'

const EMPTY = GAME.values.flatMap((value, cell) => (value === 0 ? [cell] : []))
const cellWith = (digit: number, after = -1) =>
  EMPTY.find((cell) => cell > after && GAME.puzzle.solution[cell] === digit) ?? -1

type Line = [x: number, y: number][]
/** In parts of a cell. */
const FOUR: Line[] = [
  [
    [0.35, 0.15],
    [0.2, 0.55],
    [0.75, 0.55],
  ],
  [
    [0.62, 0.3],
    [0.58, 0.88],
  ],
]
const SEVEN: Line[] = [
  [
    [0.25, 0.15],
    [0.72, 0.15],
    [0.42, 0.88],
  ],
]
const CROSS: Line[] = [
  [
    [0.2, 0.2],
    [0.8, 0.8],
  ],
  [
    [0.8, 0.2],
    [0.2, 0.8],
  ],
]

/** Playwright has no pen, but the browser does. */
async function openWithPen(page: Page) {
  await openSavedGame(page)
  const client = await page.context().newCDPSession(page)
  const send = (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', x: number, y: number) =>
    client.send('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: 'left',
      buttons: type === 'mouseReleased' ? 0 : 1,
      clickCount: 1,
      pointerType: 'pen',
    })
  const boxOf = async (cell: number) => {
    const box = await page.locator(`#cell-${String(cell)}`).boundingBox()
    if (!box) throw new Error('The cell is not visible')
    return box
  }
  return async (cell: number, lines: Line[]) => {
    const { x, y, width, height } = await boxOf(cell)
    for (const line of lines) {
      const points = line.map(([px, py]) => [x + px * width, y + py * height] as const)
      const [first, ...rest] = points
      if (!first) continue
      await send('mousePressed', ...first)
      let from = first
      for (const to of rest) {
        for (let step = 1; step <= 6; step++) {
          await send(
            'mouseMoved',
            from[0] + ((to[0] - from[0]) * step) / 6,
            from[1] + ((to[1] - from[1]) * step) / 6,
          )
        }
        from = to
      }
      await send('mouseReleased', ...from)
    }
  }
}

const cell = (page: Page, index: number) => page.locator(`#cell-${String(index)}`)
const ink = (page: Page) => page.locator('.ink path')

test('a pen writes digits into the cells, one after another', async ({ page }) => {
  const draw = await openWithPen(page)
  const [four, seven] = [cellWith(4), cellWith(7)]

  await draw(four, FOUR)
  await expect(ink(page)).toHaveAttribute('d', /^M/)
  // Moving on does not wait for the pause after a digit.
  await draw(seven, SEVEN)
  await expect(cell(page, four)).toHaveText('4')

  await expect(cell(page, seven)).toHaveText('7')
  await expect(ink(page)).toHaveAttribute('d', '')
})

test('with notes on, the pen writes notes', async ({ page }) => {
  const draw = await openWithPen(page)
  await page.getByRole('button', { name: 'Not' }).click()

  await draw(EMPTY[0] ?? 0, SEVEN)

  await expect(cell(page, EMPTY[0] ?? 0).locator('.cell-note')).toHaveText('7')
})

test('a tap selects, and a long line moves the selection along', async ({ page }) => {
  const draw = await openWithPen(page)
  await draw(40, [
    [
      [0.5, 0.5],
      [0.52, 0.5],
    ],
  ])
  await expect(cell(page, 40)).toHaveAttribute('aria-selected', 'true')

  await draw(36, [
    [
      [0.5, 0.5],
      [4.5, 0.5],
      [4.5, 2.5],
    ],
  ])
  await expect(cell(page, 58)).toHaveAttribute('aria-selected', 'true')
  await page.waitForTimeout(700)
  await expect(page.locator('.lives [data-lost="true"]')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText(/^Bir hücre seç/)
})

test('unclear writing costs nothing and asks again', async ({ page }) => {
  const draw = await openWithPen(page)
  await draw(EMPTY[0] ?? 0, CROSS)

  await expect(page.getByRole('status')).toHaveText(/^Bunu okuyamadım/)
  await expect(cell(page, EMPTY[0] ?? 0)).toHaveText('')
  await expect(page.locator('.lives [data-lost="true"]')).toHaveCount(0)
})
