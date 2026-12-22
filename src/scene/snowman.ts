import { BOARD_TOP, type Point } from '../layout/stage.ts'
import type { Clock } from './clock.ts'
import { arch, easeInOut, easeOut, lerp } from './math.ts'
import { play } from './play.ts'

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
  eyes: 'open' | 'wide' | 'shut' | 'happy'
  mouth: 'smile' | 'happy' | 'sad' | 'surprised' | 'asleep'
  /** Angle of the throwing arm. Negative is up. */
  arm: number
  /** Angle of the body. */
  lean: number
  /** Size of the snowball in his hand, from 0 to 1. */
  ball: number
}

export interface Snowman {
  readonly x: number
  lookAt: (point: Point) => void
  /** Reports player input: wakes him up, or postpones the next doze. */
  wake: () => void
  /** Returns whether this woke him up. */
  poke: () => boolean
  /**
   * Winds up and throws. `release` gets the point where the ball leaves his hand.
   * Throws asked for during one windup leave together. Returns a function that cancels.
   */
  throwAt: (target: Point, release: (hand: Point) => void) => () => void
  shakeHead: () => void
  /** Smiles for this long. Zero ends it. */
  beHappy: (ms: number) => void
  jumpForJoy: (jumps: number, height: number, duration: number) => void
  /** Raises an arm, to say that he is looking at something. */
  point: () => void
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
  let sadUntil = 0

  let doze = 0
  let hop = 0
  let squash = 0
  let arm = 0
  let lean = 0
  let shake = 0
  let ball = 0
  let startled = false
  const waiting = new Set<{ release: (hand: Point) => void }>()
  let look: Point = { x: 0, y: 0 }
  let target: Point = look

  let cancelDoze = () => {}
  let cancelHop = () => {}
  let cancelArm = () => {}
  let cancelShake = () => {}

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
    if (doze > 0.5) hopAlong(240, (p) => arch(p) * 16)
    moveDozeTo(0, 240)
  }

  function lookAt(point: Point) {
    const dx = point.x - x
    const dy = point.y - (BOARD_TOP - HEAD_HEIGHT)
    const distance = Math.hypot(dx, dy) || 1
    target = { x: dx / distance, y: dy / distance }
  }

  function windUp() {
    hopAlong(260, (p) => arch(p) * 20)
    startled = true
    cancelArm()
    const start = { arm, lean }
    cancelArm = play(clock, [
      () => ({ duration: 140, onProgress: () => {} }),
      () => ({
        duration: 300,
        onProgress: (p) => {
          arm = lerp(start.arm, -75, easeOut(p))
          lean = lerp(start.lean, 0, p)
          ball = p
          if (p === 1) letGo()
        },
      }),
      () => ({
        duration: 130,
        onProgress: (p) => {
          arm = lerp(-75, 35, p)
          lean = lerp(0, target.x < 0 ? -9 : 9, p)
        },
      }),
      () => relax(420),
    ])
  }

  function letGo() {
    const throws = [...waiting]
    waiting.clear()
    ball = 0
    startled = false
    for (const { release } of throws) release({ x: x + 40, y: BOARD_TOP - 150 })
  }

  function relax(duration: number) {
    const start = { arm, lean }
    return {
      duration,
      onProgress: (p: number) => {
        arm = lerp(start.arm, 0, easeInOut(p))
        lean = lerp(start.lean, 0, p)
      },
    }
  }

  return {
    x,
    lookAt,
    wake,
    throwAt(point, release) {
      wake()
      happyUntil = sadUntil = 0
      lookAt(point)
      const request = { release }
      waiting.add(request)
      if (waiting.size === 1) windUp()
      return () => {
        if (!waiting.delete(request) || waiting.size > 0) return
        ball = 0
        startled = false
        cancelArm()
        cancelArm = play(clock, [() => relax(200)])
      }
    },
    shakeHead() {
      wake()
      happyUntil = 0
      sadUntil = clock.now + 700
      const start = shake
      cancelShake()
      cancelShake = clock.tween(700, (p) => {
        shake = (start + Math.sin(p * Math.PI * 4) * 7) * (1 - p)
      })
    },
    beHappy(ms) {
      happyUntil = clock.now + ms
    },
    jumpForJoy(jumps, height, duration) {
      wake()
      sadUntil = 0
      hopAlong(duration, (p) => Math.abs(Math.sin(p * Math.PI * jumps)) * height * (1 - p / 2))
    },
    point() {
      const start = { arm, lean }
      cancelArm()
      cancelArm = clock.tween(520, (p) => {
        arm = start.arm * (1 - p) - arch(p) * 60
        lean = start.lean * (1 - p)
      })
    },
    poke() {
      const wasAsleep = doze > 0.5
      wake()
      happyUntil = Math.max(happyUntil, clock.now + 1100)
      hopAlong(
        520,
        (p) => Math.abs(Math.sin(p * Math.PI * 2)) * 18,
        (p) => Math.sin(p * Math.PI * 4) * 0.05 * (1 - p),
      )
      return wasAsleep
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
      const sad = now < sadUntil
      const happy = !startled && !asleep && !sad && now < happyUntil
      const blinking = !calm && now % 3700 < 130
      return {
        hop,
        squash,
        look,
        doze,
        breath: calm ? 0 : Math.sin(now / (doze > 0.5 ? 900 : 620)) * (1 + doze),
        eyes: asleep || blinking ? 'shut' : startled ? 'wide' : happy ? 'happy' : 'open',
        mouth: startled ? 'surprised' : asleep ? 'asleep' : sad ? 'sad' : happy ? 'happy' : 'smile',
        arm,
        lean: lean + shake,
        ball,
      }
    },
  }
}
