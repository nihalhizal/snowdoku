/**
 * Measures the production build in headless Chromium, on a phone-sized screen with a 4x slower CPU.
 * Run `npm run build` first, then `npm run measure`. The README explains the numbers.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { chromium, type CDPSession, type Page } from '@playwright/test'
import { preview } from 'vite'
import { DIGITS, PEERS } from '../src/engine/board.ts'
import { generatePuzzle } from '../src/engine/generator.ts'
import { createGame, type GameState, reduce } from '../src/game/game.ts'
import { serializeGame } from '../src/game/persistence.ts'

const PORT = 4174
const SLOWDOWN = 4
// Enough lives for every mistake below.
const game = { ...createGame(generatePuzzle(2026, 'easy')), lives: 1000 }
const empty = game.values.flatMap((value, cell) => (value === 0 ? [cell] : []))

/** Every undo step in use, which makes each save as large as it gets. */
const longGame = Array.from({ length: 400 }, (_, i) => i).reduce<GameState>(
  (state, i) =>
    reduce(
      reduce(state, { type: 'select', cell: empty[i % 8] ?? 0 }),
      i % 16 < 8 ? { type: 'enter', digit: 1 } : { type: 'erase' },
    ),
  game,
)

const quantile = (values: number[], q: number) =>
  values.toSorted((a, b) => a - b)[Math.ceil(values.length * q) - 1] ?? NaN
const ms = (value: number) => `${value.toFixed(1)} ms`

async function open(save: GameState) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    serviceWorkers: 'block',
  })
  await context.addInitScript((text) => {
    localStorage.setItem('snowdoku:game', text)
    const events: number[] = []
    const frames: number[] = []
    Object.assign(window, { events, frames })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as PerformanceEventTiming[]) {
        if (entry.name === 'keydown') events.push(entry.duration)
      }
    }).observe({ type: 'event', durationThreshold: 16 } as PerformanceObserverInit)
    const tick = (time: number) => {
      frames.push(time)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, serializeGame(save))
  const page = await context.newPage()
  await page.goto(`http://localhost:${String(PORT)}`)
  await page.waitForTimeout(1500)
  const client = await context.newCDPSession(page)
  await client.send('Emulation.setCPUThrottlingRate', { rate: SLOWDOWN })
  await client.send('Performance.enable')
  await page.waitForTimeout(500)
  return { page, client, close: () => context.close() }
}

const recorded = (page: Page, name: 'events' | 'frames') =>
  page.evaluate((key) => (window as unknown as Record<string, number[]>)[key] ?? [], name)

/** Seconds that the main thread has been busy since the page opened. */
async function busy(client: CDPSession) {
  const { metrics } = await client.send('Performance.getMetrics')
  return metrics.find(({ name }) => name === 'TaskDuration')?.value ?? NaN
}

async function measureFrames(label: string, during: (page: Page) => Promise<void>) {
  const { page, client, close } = await open(game)
  const skipped = (await recorded(page, 'frames')).length
  const before = await busy(client)
  await during(page)
  const work = (await busy(client)) - before
  const times = (await recorded(page, 'frames')).slice(skipped)
  await close()
  const gaps = times.slice(1).map((time, i) => time - (times[i] ?? 0))
  console.log(
    `${label}: ${String(gaps.length)} frames, p50 ${ms(quantile(gaps, 0.5))}, p95 ${ms(quantile(gaps, 0.95))},` +
      ` worst ${ms(quantile(gaps, 1))}, main thread ${ms((work * 1000) / gaps.length)} per frame`,
  )
}

/** Types right digits, wrong digits and corrections, each into the selected cell. */
async function measureTyping(label: string, save: GameState) {
  const { page, close } = await open(save)
  let presses = 0
  const press = async (key: string) => {
    await page.keyboard.press(key)
    await page.waitForTimeout(120)
    presses++
  }
  for (const cell of empty.slice(8, 20)) {
    await page.locator(`#cell-${String(cell)}`).focus()
    const clash = DIGITS.find((digit) => PEERS[cell]?.some((peer) => save.values[peer] === digit))
    await press(String(clash))
    await press('Backspace')
    await press(String(save.puzzle.solution[cell]))
  }
  await page.waitForTimeout(300)
  const slow = await recorded(page, 'events')
  await close()
  // The browser reports durations in steps of 8 ms, and only from 16 ms up.
  const all = [...slow, ...Array<number>(Math.max(0, presses - slow.length)).fill(8)]
  console.log(
    `${label}: ${String(presses)} key presses, p50 ${ms(quantile(all, 0.5))},` +
      ` p98 ${ms(quantile(all, 0.98))}, worst ${ms(quantile(all, 1))}`,
  )
}

function measureBundle() {
  const files = readdirSync('dist/assets')
  for (const [label, pattern] of [
    ['app JS', /^index-.*\.js$/],
    ['worker JS', /worker.*\.js$/],
    ['CSS', /\.css$/],
  ] as const) {
    const bytes = files
      .filter((file) => pattern.test(file))
      .map((file) => readFileSync(`dist/assets/${file}`))
    const kB = (sizes: number[]) => (sizes.reduce((sum, size) => sum + size, 0) / 1000).toFixed(1)
    console.log(
      `${label}: ${kB(bytes.map((file) => file.length))} kB, ${kB(bytes.map((file) => gzipSync(file).length))} kB gzipped`,
    )
  }
}

const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'error' })
const browser = await chromium.launch()
try {
  measureBundle()
  await measureFrames('Idle scene', (page) => page.waitForTimeout(6000))
  await measureFrames('Mistakes and corrections', async (page) => {
    for (const cell of empty.slice(0, 5)) {
      await page.locator(`#cell-${String(cell)}`).focus()
      const clash = DIGITS.find((digit) => PEERS[cell]?.some((peer) => game.values[peer] === digit))
      await page.keyboard.press(String(clash))
      await page.waitForTimeout(700)
      await page.keyboard.press('Backspace')
      await page.waitForTimeout(700)
    }
  })
  await measureTyping('Typing', game)
  await measureTyping('Typing with a full undo history', longGame)
} finally {
  await browser.close()
  await server.close()
}
