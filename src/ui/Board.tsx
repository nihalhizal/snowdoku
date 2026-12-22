import type { ReactNode } from 'react'
import { UNITS } from '../engine/board.ts'
import { tr } from '../i18n/tr.ts'
import { Cell } from './Cell.tsx'

const ROWS = UNITS.filter((unit) => unit.kind === 'row')

export function Board({ scene }: { scene: ReactNode }) {
  return (
    <div className="stage">
      {scene}
      <div className="board-frame">
        <div className="board">
          <svg className="board-lines" viewBox="0 0 936 936" aria-hidden="true">
            <path d="M318 22V914M618 22V914M22 318H914M22 618H914" />
          </svg>
          <div className="board-grid" role="grid" aria-label={tr.board}>
            {ROWS.map((row) => (
              <div key={row.index} className="board-row" role="row">
                {row.cells.map((cell) => (
                  <Cell key={cell} cell={cell} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
