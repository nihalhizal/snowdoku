import { useShallow } from 'zustand/react/shallow'
import { at } from '../engine/at.ts'
import { digitsIn } from '../engine/bits.ts'
import { columnOf, PEERS, rowOf } from '../engine/board.ts'
import type { GameState } from '../game/game.ts'
import { hintedCells } from '../game/hint.ts'
import { isClue, mistakesOf } from '../game/selectors.ts'
import { cellId } from './focusCell.ts'
import { useGame } from './useGame.ts'
import { useMessages } from './useSettings.ts'

export function Cell({ cell }: { cell: number }) {
  const text = useMessages()
  const { value, notes, clue, highlight, mistake, hinted } = useGame(
    useShallow(({ game }) => viewOf(game, cell)),
  )
  const dispatch = useGame((state) => state.dispatch)
  const digits = digitsIn(notes)
  const select = () => {
    dispatch({ type: 'select', cell })
  }

  return (
    <div
      id={cellId(cell)}
      role="gridcell"
      className="cell"
      tabIndex={highlight === 'selected' ? 0 : -1}
      aria-selected={highlight === 'selected'}
      aria-readonly={clue}
      aria-invalid={mistake}
      aria-label={text.cell({
        row: rowOf(cell) + 1,
        column: columnOf(cell) + 1,
        digit: value || null,
        notes: digits,
        clue,
        mistake,
        hinted,
      })}
      data-highlight={highlight}
      data-hinted={hinted || undefined}
      onPointerDown={select}
      onFocus={select}
    >
      {value !== 0 && <span className="cell-digit">{value}</span>}
      {digits.map((digit) => (
        <span key={digit} className="cell-note" style={{ gridArea: noteArea(digit) }}>
          {digit}
        </span>
      ))}
    </div>
  )
}

const noteArea = (digit: number) =>
  `${String(Math.ceil(digit / 3))} / ${String(((digit - 1) % 3) + 1)}`

function viewOf(game: GameState, cell: number) {
  return {
    value: at(game.values, cell),
    notes: at(game.notes, cell),
    clue: isClue(game, cell),
    highlight: highlightOf(game, cell),
    mistake: mistakesOf(game).has(cell),
    hinted: hintedCells(game.hint).includes(cell),
  }
}

function highlightOf({ selected, values }: GameState, cell: number) {
  if (cell === selected) return 'selected'
  if (values[selected] !== 0 && values[cell] === values[selected]) return 'same'
  return at(PEERS, selected).includes(cell) ? 'peer' : undefined
}
