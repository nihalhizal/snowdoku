import { useEffect, useId, useRef } from 'react'
import { Card } from './Card.tsx'
import { type Choice, choiceName, choiceOf } from './choices.ts'
import { useGame } from './useGame.ts'
import { useMessages } from './useSettings.ts'

interface Props {
  choice: Choice
  onStart: () => void
  onRestart: () => void
  onCancel: () => void
}

/** Asks before a new game replaces the one in progress. Open for as long as it is mounted. */
export function ConfirmDialog({ choice, onStart, onRestart, onCancel }: Props) {
  const text = useMessages()
  const current = useGame(({ game }) => choiceOf(game))
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const title = useId()
  // The daily puzzle is the same one anyway, unless the day has changed.
  const canRestart = choice === current && choice !== 'daily'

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
        <button type="button" className="button button-primary" onClick={onStart}>
          {text.confirm.start(choiceName(choice, text))}
        </button>
        {canRestart && (
          <button type="button" className="button" onClick={onRestart}>
            {text.confirm.restart}
          </button>
        )}
        <button ref={cancel} type="button" className="button" onClick={onCancel}>
          {text.confirm.cancel}
        </button>
      </div>
    </Card>
  )
}
