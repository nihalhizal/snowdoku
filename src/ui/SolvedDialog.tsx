import { type CSSProperties, useEffect, useId, useRef } from 'react'
import { isSolved } from '../game/selectors.ts'
import { Card, NextGame, PlayedTime } from './Card.tsx'
import { choiceOf } from './choices.ts'
import { useGame, useGameStore } from './useGame.ts'
import { useMessages } from './useSettings.ts'

/** Leaves time to see the wave over the board, the cabin lights and the friend. */
const OPENS_AFTER = 1500
const FLAKES = Array.from({ length: 14 }, (_, index) => index)

/** Congratulates the player, shows the time and offers the next game. */
export function SolvedDialog() {
  const text = useMessages()
  const store = useGameStore()
  const solved = useGame(({ game }) => isSolved(game))
  const choice = useGame(({ game }) => choiceOf(game))
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()

  // Watches for the moment of solving: a solved game that is only restored does not celebrate.
  useEffect(() => {
    let timer = 0
    const stop = store.subscribe(({ game }, { game: previous }) => {
      if (isSolved(game) === isSolved(previous)) return
      window.clearTimeout(timer)
      if (isSolved(game)) timer = window.setTimeout(() => dialog.current?.showModal(), OPENS_AFTER)
    })
    return () => {
      window.clearTimeout(timer)
      stop()
    }
  }, [store])

  return (
    <Card ref={dialog} className="solved" aria-labelledby={title} closedby="any">
      {solved && (
        <>
          <div aria-hidden="true">
            {FLAKES.map((index) => (
              <i key={index} className="flake" style={flight(index)} />
            ))}
          </div>
          <h2 id={title}>
            <span className="sr-only">{text.solved.title}</span>
            <span aria-hidden="true">
              {Array.from(text.solved.title, (letter, index) => (
                <span key={index} className="letter" style={{ '--i': index } as CSSProperties}>
                  {letter === ' ' ? '\u00a0' : letter}
                </span>
              ))}
            </span>
          </h2>
          <p>{text.solved.puzzle[choice]}</p>
          <PlayedTime />
          <NextGame
            highlighted
            onChoose={(next) => {
              dialog.current?.close()
              void store.getState().newGame(next)
            }}
          />
          <button
            type="button"
            className="button card-close"
            onClick={() => dialog.current?.close()}
          >
            {text.solved.close}
          </button>
        </>
      )}
    </Card>
  )
}

/** Every flake leaves the top edge of the card in its own direction, like loose snow. */
function flight(index: number) {
  const across = index / (FLAKES.length - 1)
  return {
    '--from': `${String(8 + across * 84)}%`,
    '--x': `${String(Math.round((across - 0.5) * 260))}px`,
    '--y': `${String(-60 - ((index * 37) % 70))}px`,
    '--size': `${String(6 + ((index * 5) % 8))}px`,
    '--late': `${String((index * 53) % 160)}ms`,
  } as CSSProperties
}
