import { FLOOR } from '../layout/stage.ts'
import type { Clock } from './clock.ts'
import { lerp } from './math.ts'
import type { Puff } from './particles.ts'
import type { Snowfield } from './snowfield.ts'

const ROAD = { from: 110, to: 890 }
const SPEED = 0.055
const REST = 1500
const TURN_WHEN_LEFT = 700

export interface PlowPose {
  x: number
  y: number
  direction: 1 | -1
  /** Snow in front of the blade, from 0 to 1. */
  pile: number
  /** Rotation of the wheels in degrees. */
  spin: number
}

export interface Plow {
  advance: (ms: number) => void
  pose: () => PlowPose
}

type State = { kind: 'driving' } | { kind: 'resting'; left: number; turned: boolean }

interface Options {
  clock: Clock
  snow: Snowfield
  puff: Puff
}

export function createPlow({ clock, snow, puff }: Options): Plow {
  let state: State = { kind: 'driving' }
  let x = 250
  let y = FLOOR
  let direction: 1 | -1 = 1
  let pile = 0
  let spin = 0

  function drive(ms: number) {
    x += direction * ms * SPEED
    y = FLOOR - Math.abs(Math.sin(clock.now / 90)) * 1.1
    spin = (spin + direction * ms * 0.4) % 360
    pile = lerp(pile, 0.45, ms * 0.002)
    snow.clear(x, ms)

    if (direction === 1 ? x > ROAD.to : x < ROAD.from) {
      state = { kind: 'resting', left: REST, turned: false }
      pile = 0
      puff({ x: x + direction * 80, y: FLOOR - 10, count: 7, speed: 0.12 })
    }
  }

  function rest(ms: number, { left, turned }: Extract<State, { kind: 'resting' }>) {
    const now = left - ms
    const turns = !turned && now <= TURN_WHEN_LEFT
    if (turns) direction = direction === 1 ? -1 : 1
    state = now > 0 ? { kind: 'resting', left: now, turned: turned || turns } : { kind: 'driving' }
  }

  return {
    advance(ms) {
      if (clock.calm) return
      if (state.kind === 'driving') drive(ms)
      else rest(ms, state)
    },
    pose: () => ({ x, y, direction, pile, spin }),
  }
}
