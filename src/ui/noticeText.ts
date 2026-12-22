import { columnOf, rowOf } from '../engine/board.ts'
import type { Notice } from '../game/game.ts'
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
    default:
      return tr.notice[notice.kind]
  }
}
