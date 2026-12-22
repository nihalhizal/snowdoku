import { FLOOR, type Point } from '../layout/stage.ts'
import type { Clock } from './clock.ts'
import { arch, clamp, easeInOut, lerp } from './math.ts'
import type { Puff } from './particles.ts'
import { play } from './play.ts'
import type { Snowfield } from './snowfield.ts'

const ROAD = { from: 110, to: 890 }
const SPEED = 0.055
const REST = 1500
const TURN_WHEN_LEFT = 700
/** From the plow's center to the front of its blade. */
const BLADE = 62
const HALF_COVER = 51

export interface PlowPose {
  x: number
  y: number
  direction: 1 | -1
  tilt: number
  squash: number
  /** Snow in front of the blade, from 0 to 1. */
  pile: number
  /** Rotation of the wheels in degrees. */
  spin: number
}

/** One covered cell to clear. */
export interface PlowJob {
  center: Point
  /** The plow leaves for this cell. From now on the job cannot be withdrawn. */
  onStart: () => void
  onArrive: () => void
  /** Everything left of `x` is clear. */
  onSweep: (x: number) => void
  onDone: () => void
}

export interface Plow {
  /** Jobs are done one at a time, in order. */
  enqueue: (job: PlowJob) => void
  /** Returns false when it is too late. */
  withdraw: (job: PlowJob) => boolean
  /** Drops all jobs and returns to the road. */
  abandon: () => void
  advance: (ms: number) => void
  pose: () => PlowPose
}

type State =
  { kind: 'driving' } | { kind: 'resting'; left: number; turned: boolean } | { kind: 'working' }

interface Options {
  clock: Clock
  snow: Snowfield
  puff: Puff
}

export function createPlow({ clock, snow, puff }: Options): Plow {
  let state: State = { kind: 'driving' }
  let jobs: PlowJob[] = []
  let cancelWork = () => {}

  let x = 250
  let y = FLOOR
  let direction: 1 | -1 = 1
  let tilt = 0
  let squash = 0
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

  function startNextJob() {
    if (clock.calm) {
      for (const job of jobs.splice(0)) finishAtOnce(job)
    }
    const job = jobs.shift()
    if (!job) {
      state = { kind: 'driving' }
      return
    }
    state = { kind: 'working' }
    direction = 1
    job.onStart()
    cancelWork = play(clock, [
      () => crouch(130, 0.16),
      () => leap({ x: job.center.x - 125, y: job.center.y + 45 }, 70, -9),
      () => sweep(job),
      ...returnToRoad(job.center.x),
    ])
  }

  function finishAtOnce(job: PlowJob) {
    job.onStart()
    job.onDone()
  }

  const crouch = (duration: number, depth: number) => ({
    duration,
    onProgress: (p: number) => {
      squash = arch(p) * depth
    },
  })

  function leap(to: Point, height: number, lean: number) {
    const from = { x, y, tilt, squash }
    return {
      duration: 400 + Math.abs(to.y - from.y) * 0.22,
      onProgress: (p: number) => {
        const eased = easeInOut(p)
        x = lerp(from.x, to.x, eased)
        y = lerp(from.y, to.y, eased) - arch(p) * height
        tilt = from.tilt * (1 - p) + Math.sin(p * Math.PI * 2) * lean
        squash = from.squash * (1 - p)
      },
    }
  }

  function sweep({ center, onArrive, onSweep, onDone }: PlowJob) {
    const ground = center.y + 45
    const left = center.x - HALF_COVER
    const right = center.x + HALF_COVER
    puff({ x, y: ground, count: 4, speed: 0.08 })
    onArrive()
    return {
      duration: 560,
      onProgress: (p: number) => {
        x = lerp(center.x - 125, center.x - 10, easeInOut(p))
        y = ground - Math.abs(Math.sin(p * 20)) * 1.6
        const edge = clamp(x + BLADE, left, right)
        pile = (edge - left) / (right - left)
        onSweep(edge)
        if (p < 1) return
        pile = 0
        onDone()
        puff({ x: center.x + 66, y: ground - 20, count: 16, speed: 0.26 })
      },
    }
  }

  const returnToRoad = (toX: number) => [
    () => leap({ x: clamp(toX, 120, 880), y: FLOOR }, 46, 7),
    () => {
      puff({ x, y: FLOOR, count: 6, speed: 0.1 })
      return crouch(160, 0.14)
    },
    () => {
      startNextJob()
      return { duration: 1, onProgress: () => {} }
    },
  ]

  return {
    enqueue(job) {
      jobs.push(job)
      if (state.kind !== 'working') startNextJob()
    },
    withdraw(job) {
      const waiting = jobs.includes(job)
      jobs = jobs.filter((item) => item !== job)
      return waiting
    },
    abandon() {
      jobs = []
      if (state.kind !== 'working') return
      cancelWork()
      pile = 0
      cancelWork = play(clock, returnToRoad(x))
    },
    advance(ms) {
      if (clock.calm) return
      if (state.kind === 'driving') drive(ms)
      else if (state.kind === 'resting') rest(ms, state)
      else spin = (spin + ms * 0.7) % 360
    },
    pose: () => ({ x, y, direction, tilt, squash, pile, spin }),
  }
}
