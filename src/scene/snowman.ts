import { BOARD_TOP, type Point } from '../layout/stage.ts'
import type { Clock } from './clock.ts'
import { lerp } from './math.ts'

const DOZE_AFTER = 25_000
const HEAD_HEIGHT = 128
/** From this point of falling asleep, he looks asleep. */
const ASLEEP = 0.6

export interface SnowmanPose {
  /** Height above the snow. */
  hop: number
  squash: number
  /** Direction of the head, at most 1 long. */
  look: Point
  /** 0 is awake, 1 is asleep. */
  doze: number
  /** From -1 to 1, or twice that when asleep. */
  breath: number
  eyes: 'open' | 'shut' | 'happy'
  mouth: 'smile' | 'happy' | 'asleep'
}

export interface Snowman {
  readonly x: number
  lookAt: (point: Point) => void
  /** Reports player input: wakes him up, or postpones the next doze. */
  wake: () => void
  poke: () => void
  setMayDoze: (mayDoze: boolean) => void
  advance: (ms: number) => void
  pose: () => SnowmanPose
}

export function createSnowman(clock: Clock): Snowman {
  const x = 690
  let state: 'awake' | 'dozing' = 'awake'
  let mayDoze = true
  let lastInput = clock.now
  let happyUntil = 0

  let doze = 0
  let hop = 0
  let squash = 0
  let look: Point = { x: 0, y: 0 }
  let target: Point = look

  let cancelDoze = () => {}
  let cancelHop = () => {}

  function moveDozeTo(end: number, duration: number) {
    const start = doze
    cancelDoze()
    cancelDoze = clock.tween(duration, (progress) => {
      doze = lerp(start, end, progress)
    })
  }

  /** Starts from the current height, so a new hop never makes him jump. */
  function hopAlong(
    duration: number,
    height: (p: number) => number,
    squeeze: (p: number) => number = () => 0,
  ) {
    const start = { hop, squash }
    cancelHop()
    cancelHop = clock.tween(duration, (progress) => {
      hop = start.hop * (1 - progress) + height(progress)
      squash = start.squash * (1 - progress) + squeeze(progress)
      if (progress === 1) hop = squash = 0
    })
  }

  function wake() {
    lastInput = clock.now
    if (state === 'awake') return
    state = 'awake'
    if (doze > 0.5) hopAlong(240, (p) => Math.sin(p * Math.PI) * 16)
    moveDozeTo(0, 240)
  }

  return {
    x,
    lookAt(point) {
      const dx = point.x - x
      const dy = point.y - (BOARD_TOP - HEAD_HEIGHT)
      const distance = Math.hypot(dx, dy) || 1
      target = { x: dx / distance, y: dy / distance }
    },
    wake,
    poke() {
      wake()
      happyUntil = clock.now + 1100
      hopAlong(
        520,
        (p) => Math.abs(Math.sin(p * Math.PI * 2)) * 18,
        (p) => Math.sin(p * Math.PI * 4) * 0.05 * (1 - p),
      )
    },
    setMayDoze(value) {
      mayDoze = value
    },
    advance(ms) {
      if (state === 'awake' && mayDoze && clock.now - lastInput > DOZE_AFTER) {
        state = 'dozing'
        moveDozeTo(1, 900)
      }
      const turn = clock.calm ? 1 : Math.min(1, ms * 0.01)
      look = { x: lerp(look.x, target.x, turn), y: lerp(look.y, target.y, turn) }
    },
    pose() {
      const { now, calm } = clock
      const asleep = doze > ASLEEP
      const happy = !asleep && now < happyUntil
      const blinking = !calm && now % 3700 < 130
      return {
        hop,
        squash,
        look,
        doze,
        breath: calm ? 0 : Math.sin(now / (doze > 0.5 ? 900 : 620)) * (1 + doze),
        eyes: asleep || blinking ? 'shut' : happy ? 'happy' : 'open',
        mouth: asleep ? 'asleep' : happy ? 'happy' : 'smile',
      }
    },
  }
}
