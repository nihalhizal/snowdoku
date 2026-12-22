import type { Clock } from './clock.ts'
import { arch, easeOut, lerp } from './math.ts'
import { play } from './play.ts'

/** Scarf, three buttons, two mittens, hat and pompom, in the order they are earned. */
export const GIFT_COUNT = 8
const ALL_BOXES = 9

export interface FriendPose {
  visible: boolean
  hop: number
  scale: number
}

export interface Rewards {
  /** Shows what `boxes` completed boxes have earned. `settled` skips the arrival. */
  show: (boxes: number, options?: { settled?: boolean }) => void
  /** How far each gift has arrived, from 0 to 1. */
  gifts: () => readonly number[]
  /** Brightness of the cabin windows, from 0 to 1. */
  lights: () => number
  friend: () => FriendPose
}

const AWAY: FriendPose = { visible: false, hop: 0, scale: 1 }
const HERE: FriendPose = { visible: true, hop: 0, scale: 1 }

export function createRewards(clock: Clock): Rewards {
  const amounts = Array.from({ length: GIFT_COUNT }, () => 0)
  const cancels = amounts.map(() => () => {})
  let earned = 0
  let brightness = 0
  let friend = AWAY
  let cancelLights = () => {}
  let cancelFriend = () => {}

  function showGift(index: number, visible: boolean, settled: boolean) {
    cancels[index]?.()
    amounts[index] = visible && settled ? 1 : 0
    if (!visible || settled) return
    cancels[index] = clock.tween(420, (p) => {
      amounts[index] = easeOut(p)
    })
  }

  function dimLightsTo(end: number) {
    const start = brightness
    cancelLights()
    if (start === end) return
    cancelLights = clock.tween(500, (p) => {
      brightness = lerp(start, end, p)
    })
  }

  function showFriend(visible: boolean, settled: boolean) {
    cancelFriend()
    friend = visible && settled ? HERE : AWAY
    if (!visible || settled) return
    cancelFriend = play(clock, [
      () => ({ duration: 500, onProgress: () => {} }),
      () => ({
        duration: 520,
        onProgress: (p) => {
          friend =
            p === 1 ? HERE : { visible: true, hop: arch(p) * 46, scale: lerp(0.6, 1, easeOut(p)) }
        },
      }),
    ])
  }

  return {
    show(boxes, { settled = false } = {}) {
      const before = earned
      earned = boxes
      for (let index = 0; index < GIFT_COUNT; index++) {
        const visible = index < boxes
        if (settled || visible !== index < before) showGift(index, visible, settled)
      }
      dimLightsTo(boxes === ALL_BOXES ? 1 : 0)
      if (settled || (boxes === ALL_BOXES) !== (before === ALL_BOXES)) {
        showFriend(boxes === ALL_BOXES, settled)
      }
    },
    gifts: () => amounts,
    lights: () => brightness,
    friend: () => friend,
  }
}
