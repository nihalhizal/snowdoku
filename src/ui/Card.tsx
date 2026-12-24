import type { ComponentProps } from 'react'
import { DIFFICULTIES, type Difficulty } from '../engine/difficulty.ts'
import { formatTime } from './formatTime.ts'
import { useGame } from './useGame.ts'
import { useMessages, useSettings } from './useSettings.ts'

/** Uneven, thin at the ends and bent over the corners, like the snow on the board. */
const SNOW =
  'M6 42Q1 46 2 38 4 31 9 26 14 21 23 19 32 17 49 16 66 15 85 16 104 17 125 15 146 13 167 14 188 15 210 14 232 12 252 14 272 15 293 14 314 14 330 16 346 17 356 19 366 21 371 26 376 31 378 38 379 46 375 42 371 39 364 36 358 32 347 31 336 30 324 32 312 34 298 32 284 30 265 31 246 32 229 31 212 30 196 32 180 34 163 32 146 30 127 31 108 32 93 31 78 30 64 32 50 34 37 32 24 31 17 34 10 38 6 42Z'

/** A dialog with snow on top. */
export function Card({ className = '', children, ...props }: ComponentProps<'dialog'>) {
  const calm = useSettings(({ settings }) => settings.calmScene)
  return (
    <dialog className={`card ${className}`} data-calm={calm || undefined} {...props}>
      <svg className="card-snow" viewBox="0 0 380 48" preserveAspectRatio="none" aria-hidden="true">
        <path d={SNOW} />
      </svg>
      {children}
    </dialog>
  )
}

export function PlayedTime() {
  const text = useMessages()
  const seconds = useGame(({ game }) => game.seconds)
  return (
    <p className="card-time">
      <small>{text.yourTime}</small>
      {formatTime(seconds)}
    </p>
  )
}

/** The games to go on with. `highlighted` marks the kind that was just played. */
export function NextGame({
  highlighted = false,
  onChoose,
}: {
  highlighted?: boolean
  onChoose: (choice: Difficulty) => void
}) {
  const text = useMessages()
  const current = useGame(({ game }) => game.puzzle.difficulty)
  return (
    <div className="card-next" role="group" aria-label={text.newGame}>
      <p aria-hidden="true">{text.newGame}</p>
      {DIFFICULTIES.map((choice) => (
        <button
          key={choice}
          type="button"
          className={highlighted && choice === current ? 'button button-primary' : 'button'}
          onClick={() => {
            onChoose(choice)
          }}
        >
          {text.difficulty[choice]}
        </button>
      ))}
    </div>
  )
}
