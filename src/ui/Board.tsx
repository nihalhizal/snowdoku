import { type ReactNode, useRef } from 'react'
import { UNITS } from '../engine/board.ts'
import { Cell } from './Cell.tsx'
import { GameStatus } from './GameStatus.tsx'
import { usePen } from './usePen.ts'
import { useMessages } from './useSettings.ts'

const ROWS = UNITS.filter((unit) => unit.kind === 'row')

export function Board({ scene }: { scene: ReactNode }) {
  const text = useMessages()
  const grid = useRef<HTMLDivElement>(null)
  usePen(grid)
  return (
    <div className="stage">
      {scene}
      <GameStatus />
      <div className="board-frame">
        <div className="board">
          <svg className="board-lines" viewBox="0 0 936 936" aria-hidden="true">
            <path d="M318 22V914M618 22V914M22 318H914M22 618H914" />
          </svg>
          <div ref={grid} className="board-grid" role="grid" aria-label={text.board}>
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
