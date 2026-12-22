import { expect, test } from 'vitest'
import { type Digit, UNITS } from '../engine/board.ts'
import type { Step, Technique } from '../engine/techniques.ts'
import { tr } from '../i18n/tr.ts'
import { noticeText } from './noticeText.ts'

const unit = (kind: 'row' | 'column' | 'box', number: number) => {
  const found = UNITS.find((item) => item.kind === kind && item.index === number - 1)
  if (!found) throw new Error('No such unit')
  return found
}
const step = (
  technique: Technique,
  digits: Digit[],
  units: Step['units'],
  cells: number[],
): Step => ({ technique, digits, units, cells, placement: null, eliminations: [] })
const explain = (item: Step, index = 0) =>
  noticeText(
    {
      kind: 'hint',
      hint: { steps: Array.from({ length: index + 1 }, () => item), index, explained: true },
    },
    tr,
  )

const NAKED = step('nakedSingle', [4], [unit('box', 1), unit('row', 1), unit('column', 3)], [2])
const X_WING = step('xWing', [6], [unit('row', 2), unit('row', 7)], [9, 12, 54, 57])

test('points at one unit, or at both lines of an X-wing', () => {
  const area = (item: Step) =>
    noticeText({ kind: 'hint', hint: { steps: [item], index: 0, explained: false } }, tr)

  expect(area(NAKED)).toMatch(/^Kardan adam 1\. kutuya bakıyor\./)
  expect(area(X_WING)).toMatch(/^Kardan adam 2\. ve 7\. satıra bakıyor\./)
})

test.each([
  [NAKED, '1. satır, 3. sütun: buraya tek sayı sığıyor. Satırına, sütununa ve kutusuna bak.'],
  [
    step('hiddenSingle', [4], [unit('column', 3)], [2]),
    '1. satır, 3. sütun: bu sütunda bir sayı yalnızca buraya sığıyor.',
  ],
  [
    step('pointingPair', [4], [unit('box', 1)], [2, 11]),
    'Bu kutuda 4 ancak işaretli yerlere sığar. 3. sütunda kutu dışındakileri ele.',
  ],
  [
    step('nakedPair', [3, 7], [unit('box', 1)], [0, 2]),
    'İşaretli iki hücre 3 ve 7 sayılarını paylaşıyor. Bu kutunun kalanından onları ele.',
  ],
  [
    step('hiddenPair', [3, 7], [unit('row', 1)], [0, 2]),
    'Bu satırda 3 ve 7 yalnızca işaretli iki hücreye sığar. Oradaki diğer sayıları ele.',
  ],
  [X_WING, '6, 2. ve 7. satırda aynı iki sütuna sığıyor. O sütunların kalanından ele.'],
])('explains $technique', (item, text) => {
  expect(explain(item)).toBe(text)
})

test('says when a digit depends on earlier steps', () => {
  expect(explain(NAKED, 1)).toBe(
    '1. satır, 3. sütun: elediklerinden sonra buraya tek bir sayı kalıyor.',
  )
})
