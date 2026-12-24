import { useEffect, useId, useRef } from 'react'
import type { Difficulty } from '../engine/difficulty.ts'
import { Card } from './Card.tsx'
import { useGame } from './useGame.ts'
import { useMessages } from './useSettings.ts'

interface Props {
  choice: Difficulty
  onStart: () => void
  onRestart: () => void
  onCancel: () => void
}

/** Asks before a new game replaces the one in progress. Open for as long as it is mounted. */
export function ConfirmDialog({ choice, onStart, onRestart, onCancel }: Props) {
  const text = useMessages()
  const current = useGame(({ game }) => game.puzzle.difficulty)
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const title = useId()

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
    // The choice that loses nothing.
    cancel.current?.focus()
  }, [])

  return (
    <Card ref={dialog} aria-labelledby={title} closedby="any" onClose={onCancel}>
      <h2 id={title}>{text.confirm.title}</h2>
      <p>{text.confirm.detail}</p>
      <div className="card-choices">
        <button ref={cancel} type="button" className="button button-primary" onClick={onCancel}>
          {text.confirm.cancel}
        </button>
        <button type="button" className="button" onClick={onStart}>
          {text.confirm.start(text.difficulty[choice])}
        </button>
        {choice === current && (
          <button type="button" className="button" onClick={onRestart}>
            {text.confirm.restart}
          </button>
        )}
      </div>
    </Card>
  )
}
