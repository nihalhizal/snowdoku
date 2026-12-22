import { columnOf, rowOf } from '../engine/board.ts'
import type { Notice } from '../game/game.ts'
import { currentStep, type Hint, unitsToSearch } from '../game/hint.ts'
import type { Messages } from '../i18n/messages.ts'

export function noticeText(notice: Notice | null, text: Messages): string {
  if (!notice) return ''
  switch (notice.kind) {
    case 'conflict':
      return text.notice.conflict(
        notice.digit,
        notice.unit,
        rowOf(notice.cell) + 1,
        columnOf(notice.cell) + 1,
      )
    case 'wrong':
      return text.notice.wrong(notice.digit)
    case 'boxCompleted':
      return text.notice.boxCompleted(notice.boxes)
    case 'hiddenMistake':
      return text.notice.hiddenMistake(notice.box + 1)
    case 'hint':
      return hintText(notice.hint, text)
    default:
      return text.notice[notice.kind]
  }
}

function hintText(hint: Hint, text: Messages): string {
  const step = currentStep(hint)
  if (!hint.explained) return text.hintArea(unitsToSearch(step))

  const [first = 0, second = first] = step.cells
  return text.hintReason(step.technique, {
    digits: step.digits,
    units: step.units,
    row: rowOf(first) + 1,
    column: columnOf(first) + 1,
    inRow: rowOf(first) === rowOf(second),
    chained: hint.index > 0,
  })
}
