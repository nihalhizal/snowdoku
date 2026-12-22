import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { runLoop } from './loop.ts'

let hidden = false
const onFrame = vi.fn()
let stop: () => void

function setHidden(value: boolean) {
  hidden = value
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
  onFrame.mockClear()
  stop = runLoop(onFrame)
})

afterEach(() => {
  stop()
  hidden = false
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('reports the time between frames', () => {
  vi.advanceTimersByTime(160)

  expect(onFrame.mock.calls.length).toBeGreaterThan(5)
  expect(onFrame).toHaveBeenLastCalledWith(16)
})

test('stops while the tab is hidden and does not catch up afterwards', () => {
  vi.advanceTimersByTime(160)
  setHidden(true)
  expect(vi.getTimerCount()).toBe(0)

  vi.advanceTimersByTime(60_000)
  onFrame.mockClear()
  setHidden(false)
  vi.advanceTimersByTime(160)

  const longest = Math.max(...onFrame.mock.calls.map(([ms]) => Number(ms)))
  expect(longest).toBeLessThanOrEqual(16)
})

test('stops for good', () => {
  stop()
  setHidden(false)

  expect(vi.getTimerCount()).toBe(0)
})
