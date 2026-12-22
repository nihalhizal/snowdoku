import { type Digit, DIGITS } from '../engine/board.ts'
import { isSolved, remainingOf } from '../game/selectors.ts'
import { tr } from '../i18n/tr.ts'
import { useGame } from './useGame.ts'

export function Controls() {
  const dispatch = useGame((state) => state.dispatch)
  const noteMode = useGame(({ game }) => game.noteMode)
  const solved = useGame(({ game }) => isSolved(game))
  const canUndo = useGame(({ game }) => game.past.length > 0)
  const canRedo = useGame(({ game }) => game.future.length > 0)

  return (
    <div className="controls" role="group" aria-label={tr.controls}>
      {DIGITS.map((digit) => (
        <DigitKey key={digit} digit={digit} />
      ))}
      <button
        type="button"
        className="key key-erase"
        disabled={solved}
        onClick={() => {
          dispatch({ type: 'erase' })
        }}
      >
        {tr.erase}
      </button>
      <button
        type="button"
        className="button tool"
        aria-pressed={noteMode}
        onClick={() => {
          dispatch({ type: 'toggleNoteMode' })
        }}
      >
        {tr.notes}
      </button>
      <button
        type="button"
        className="button tool"
        disabled={!canUndo || solved}
        onClick={() => {
          dispatch({ type: 'undo' })
        }}
      >
        {tr.undo}
      </button>
      <button
        type="button"
        className="button tool"
        disabled={!canRedo || solved}
        onClick={() => {
          dispatch({ type: 'redo' })
        }}
      >
        {tr.redo}
      </button>
      <button
        type="button"
        className="button button-primary tool"
        disabled={solved}
        onClick={() => {
          dispatch({ type: 'hint' })
        }}
      >
        {tr.hint}
      </button>
    </div>
  )
}

function DigitKey({ digit }: { digit: Digit }) {
  const dispatch = useGame((state) => state.dispatch)
  const remaining = useGame(({ game }) => remainingOf(game, digit))

  return (
    <button
      type="button"
      className="key"
      disabled={remaining === 0}
      onClick={() => {
        dispatch({ type: 'enter', digit })
      }}
    >
      <span className="sr-only">{tr.digitKey(digit, remaining)}</span>
      <span aria-hidden="true">{digit}</span>
      <small aria-hidden="true">{remaining || ''}</small>
    </button>
  )
}
