import { type Digit, DIGITS } from './board.ts'

/** Sets of digits are stored as bitmasks, where bit n stands for digit n. */
export const bitOf = (digit: Digit) => 1 << digit

export const digitsIn = (mask: number): Digit[] => DIGITS.filter((digit) => mask & bitOf(digit))

export function countBits(mask: number): number {
  let count = 0
  for (let rest = mask; rest !== 0; rest &= rest - 1) count++
  return count
}
