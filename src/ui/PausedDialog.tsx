import { useEffect, useId, useRef } from 'react'
import { Card, PlayedTime } from './Card.tsx'
import { useGame } from './useGame.ts'
import { useMessages } from './useSettings.ts'

/** Waits for a player who comes back. Open for as long as it is mounted. */
export function PausedDialog() {
  const text = useMessages().paused
  const resume = useGame((state) => state.resume)
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  return (
    // Every way to close it goes on with the game: there is nothing else to choose.
    <Card ref={dialog} aria-labelledby={title} closedby="any" onClose={resume}>
      <h2 id={title}>{text.title}</h2>
      <p>{text.detail}</p>
      <PlayedTime />
      <button
        type="button"
        className="button button-primary card-main"
        // Closing gives the focus back to where it was.
        onClick={() => dialog.current?.close()}
      >
        {text.resume}
      </button>
    </Card>
  )
}
