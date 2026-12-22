import { columnOf, rowOf } from '../engine/board.ts'
import type { Notice } from '../game/game.ts'
import { currentStep, type Hint, unitsToSearch } from '../game/hint.ts'
import { tr } from '../i18n/tr.ts'

export function noticeText(notice: Notice | null): string {
  if (!notice) return ''
  switch (notice.kind) {
    case 'conflict':
      return tr.notice.conflict(
        notice.digit,
        notice.unit,
        rowOf(notice.cell) + 1,
        columnOf(notice.cell) + 1,
      )
    case 'wrong':
      return tr.notice.wrong(notice.digit)
    case 'boxCompleted':
      return tr.notice.boxCompleted(notice.boxes)
    case 'hiddenMistake':
      return tr.notice.hiddenMistake(notice.box + 1)
    case 'hint':
      return hintText(notice.hint)
    default:
      return tr.notice[notice.kind]
  }
}

function hintText(hint: Hint): string {
  const step = currentStep(hint)
  if (!hint.explained) return tr.hintArea(unitsToSearch(step))

  const [first = 0, second = first] = step.cells
  return tr.hintReason(step.technique, {
    digits: step.digits,
    units: step.units,
    row: rowOf(first) + 1,
    column: columnOf(first) + 1,
    inRow: rowOf(first) === rowOf(second),
    chained: hint.index > 0,
  })
}
