import { type Digit, DIGITS } from '../engine/board.ts'
import { isOver, remainingOf } from '../game/selectors.ts'
import { useGame } from './useGame.ts'
import { useMessages } from './useSettings.ts'

export function Controls() {
  const text = useMessages()
  const dispatch = useGame((state) => state.dispatch)
  const noteMode = useGame(({ game }) => game.noteMode)
  const over = useGame(({ game }) => isOver(game))
  const canUndo = useGame(({ game }) => game.past.length > 0)
  const canRedo = useGame(({ game }) => game.future.length > 0)

  return (
    <div className="controls" role="group" aria-label={text.controls}>
      {DIGITS.map((digit) => (
        <DigitKey key={digit} digit={digit} />
      ))}
      <button
        type="button"
        className="key key-erase"
        disabled={over}
        onClick={() => {
          dispatch({ type: 'erase' })
        }}
      >
        {text.erase}
      </button>
      <button
        type="button"
        className="button tool"
        aria-pressed={noteMode}
        onClick={() => {
          dispatch({ type: 'toggleNoteMode' })
        }}
      >
        {text.notes}
      </button>
      <button
        type="button"
        className="button tool"
        disabled={!canUndo || over}
        onClick={() => {
          dispatch({ type: 'undo' })
        }}
      >
        {text.undo}
      </button>
      <button
        type="button"
        className="button tool"
        disabled={!canRedo || over}
        onClick={() => {
          dispatch({ type: 'redo' })
        }}
      >
        {text.redo}
      </button>
      <button
        type="button"
        className="button button-primary tool"
        disabled={over}
        onClick={() => {
          dispatch({ type: 'hint' })
        }}
      >
        {text.hint}
      </button>
    </div>
  )
}

function DigitKey({ digit }: { digit: Digit }) {
  const text = useMessages()
  const dispatch = useGame((state) => state.dispatch)
  const remaining = useGame(({ game }) => remainingOf(game, digit))
  const over = useGame(({ game }) => isOver(game))

  return (
    <button
      type="button"
      className="key"
      disabled={remaining === 0 || over}
      onClick={() => {
        dispatch({ type: 'enter', digit })
      }}
    >
      <span className="sr-only">{text.digitKey(digit, remaining)}</span>
      <span aria-hidden="true">{digit}</span>
      <small aria-hidden="true">{remaining || ''}</small>
    </button>
  )
}
