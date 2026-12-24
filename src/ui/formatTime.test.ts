import { expect, test } from 'vitest'
import { formatTime } from './formatTime.ts'

test.each([
  [0, '0:00'],
  [9, '0:09'],
  [75, '1:15'],
  [3599, '59:59'],
  [3675, '1:01:15'],
])('%i seconds are shown as %s', (seconds, text) => {
  expect(formatTime(seconds)).toBe(text)
})
