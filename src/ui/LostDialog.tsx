import { useEffect, useId, useRef } from 'react'
import { isLost } from '../game/selectors.ts'
import { Card, NextGame, PlayedTime } from './Card.tsx'
import { useGame, useGameStore } from './useGame.ts'
import { useMessages } from './useSettings.ts'

/** Leaves time to see what the last snowball hits. */
const OPENS_AFTER = 1300

/** Opens after the last life. The board is locked, so the only ways out are the ways on. */
export function LostDialog() {
  const text = useMessages()
  const store = useGameStore()
  const lost = useGame(({ game }) => isLost(game))
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()

  useEffect(() => {
    const open = () => dialog.current?.showModal()
    let timer = 0
    // A lost game that was saved.
    if (isLost(store.getState().game)) open()
    const stop = store.subscribe(({ game }, { game: previous }) => {
      if (isLost(game) === isLost(previous)) return
      window.clearTimeout(timer)
      if (isLost(game)) timer = window.setTimeout(open, OPENS_AFTER)
    })
    return () => {
      window.clearTimeout(timer)
      stop()
    }
  }, [store])

  return (
    <Card
      ref={dialog}
      aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault()
      }}
      // Browsers close a dialog on the second Escape, whatever the page says.
      onClose={() => {
        const { game, preparing } = store.getState()
        if (isLost(game) && !preparing) dialog.current?.showModal()
      }}
    >
      {lost && (
        <>
          <h2 id={title}>{text.lost.title}</h2>
          <p>{text.lost.detail}</p>
          <PlayedTime />
          <button
            type="button"
            className="button button-primary card-main"
            onClick={() => {
              store.getState().dispatch({ type: 'restart' })
              dialog.current?.close()
            }}
          >
            {text.restart}
          </button>
          <NextGame
            onChoose={(choice) => {
              void store.getState().newGame(choice)
              dialog.current?.close()
            }}
          />
        </>
      )}
    </Card>
  )
}
