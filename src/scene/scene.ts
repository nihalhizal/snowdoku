import { createRng } from '../engine/rng.ts'
import type { GameEvent } from '../game/events.ts'
import { BOARD_TOP, FLOOR, type Point, STAGE_HEIGHT, STAGE_WIDTH } from '../layout/stage.ts'
import { CABIN_OUTLINE, createBackdrop } from './backdrop.ts'
import { createClock } from './clock.ts'
import { createCovers } from './covers.ts'
import { createDirector } from './director.ts'
import { createFriendView } from './friendView.ts'
import { createParticles, type Puff, type Smoke } from './particles.ts'
import { createPlow } from './plow.ts'
import { createPlowView } from './plowView.ts'
import { createRewards } from './rewards.ts'
import { createLauncher } from './snowball.ts'
import { createSnowfall } from './snowfall.ts'
import { createSnowfield } from './snowfield.ts'
import { createSnowman } from './snowman.ts'
import { createSnowmanView } from './snowmanView.ts'
import { draw, svgElement } from './svg.ts'

interface Options {
  /** Makes a digit jump out for a moment, after `delay` milliseconds. Not called when calm. */
  popDigit: (cell: number, delay: number) => void
  /** A snowball hit a digit. Not called when calm. */
  onImpact: () => void
  /** The plow starts to clear a cell. Not called when calm. */
  onSweep: () => void
  /** The player touched the plow, and it speeds up. Not called when calm. */
  onBoost: () => void
  /** The player touched the cabin, and its lights blink. Not called when calm. */
  onTwinkle: () => void
  /** The player touched the snowman. */
  onPoke: () => void
  /** The player woke the snowman by touching him. */
  onWoken: () => void
}

export interface Scene {
  handle: (event: GameEvent) => void
  lookAt: (point: Point) => void
  /** Reports player input, so the snowman stays awake. */
  wake: () => void
  setMayDoze: (mayDoze: boolean) => void
  /** Calm scenes show the same states without movement. */
  setCalm: (calm: boolean) => void
  advance: (ms: number) => void
  destroy: () => void
}

/** Draws the scene into `host`. It listens to the game but never changes it, and does not start by itself. */
export function createScene(
  host: HTMLElement,
  { popDigit, onImpact, onSweep, onBoost, onTwinkle, onPoke, onWoken }: Options,
): Scene {
  const clock = createClock()
  const { ledge, ground } = createSnow()

  const rewards = createRewards(clock)
  const backdrop = createBackdrop(clock, rewards, onTwinkle)
  const cabin = svgElement('path', { class: 'cabin', d: CABIN_OUTLINE, fill: 'transparent' })
  cabin.addEventListener('pointerdown', backdrop.twinkle)
  const snowfall = createSnowfall(clock)
  const front = svgElement('svg', {
    class: 'scene-drawing scene-front',
    viewBox: `0 0 ${String(STAGE_WIDTH)} ${String(STAGE_HEIGHT)}`,
  })

  const ledgeSnow = svgElement('path', { fill: 'var(--color-snow)' })
  const groundSnow = svgElement('path', { fill: 'var(--color-snow)' })
  const groundEdge = svgElement('path', {
    fill: '#c8cffb',
    opacity: 0.55,
    d: `M-1700 ${String(FLOOR)}H3000V${String(FLOOR + 14)}H-1700z`,
  })
  const loose = svgElement('g')
  const particles = createParticles(loose)
  const puff: Puff = (options) => {
    if (!clock.calm) particles.puff(options)
  }
  const smoke: Smoke = (options) => {
    if (!clock.calm) particles.smoke(options)
  }
  const covers = svgElement('g')
  const marks = svgElement('g')
  const flying = svgElement('g')

  const snowman = createSnowman(clock)
  const plow = createPlow({ clock, snow: ground, puff, smoke, onBoost })
  const snowmanView = createSnowmanView(snowman, rewards, clock, { onPoke, onWoken })
  const friendView = createFriendView(rewards, snowman.x + 118)
  const plowView = createPlowView(plow, clock)

  const director = createDirector({
    snowman,
    plow,
    covers: createCovers(covers, clock, puff),
    launch: createLauncher(flying, clock, puff),
    rewards,
    marks,
    onImpact: () => {
      if (!clock.calm) onImpact()
    },
    onSweep: () => {
      if (!clock.calm) onSweep()
    },
    popDigit: (cell, delay = 0) => {
      if (!clock.calm) popDigit(cell, delay)
    },
  })

  front.append(
    cabin,
    covers,
    marks,
    ledgeSnow,
    groundEdge,
    groundSnow,
    snowmanView.element,
    friendView.element,
    plowView.element,
    flying,
    loose,
  )
  host.append(backdrop.element, snowfall.element, front)

  function drawAll() {
    draw(ledgeSnow, 'd', ledge.outline(BOARD_TOP + 4))
    draw(groundSnow, 'd', ground.outline(FLOOR))
    backdrop.draw()
    snowmanView.draw()
    friendView.draw()
    plowView.draw()
  }
  drawAll()

  return {
    handle: director.handle,
    lookAt: snowman.lookAt,
    wake: snowman.wake,
    setMayDoze: snowman.setMayDoze,
    setCalm(calm) {
      clock.setCalm(calm)
      if (calm) particles.clear()
    },
    advance(ms) {
      clock.advance(ms)
      if (!clock.calm) {
        ledge.gather(ms)
        ground.gather(ms)
      }
      snowfall.advance(ms)
      snowman.advance(ms)
      plow.advance(ms)
      particles.advance(ms)
      drawAll()
    },
    destroy() {
      snowfall.destroy()
      host.replaceChildren()
    },
  }
}

function createSnow() {
  const rng = createRng(1)
  const ledge = createSnowfield({
    from: 38,
    to: 962,
    initial: Array.from({ length: 48 }, (_, k) => 12 + Math.sin(k * 0.7) * 3 + rng() * 3),
    limit: (k) => 24 + Math.sin(k * 0.9) * 4,
    growth: 0.0004,
    tapered: true,
  })
  // Reaches far beyond the stage, so it fills wide screens.
  const ground = createSnowfield({
    from: -1700,
    to: 3000,
    initial: Array.from({ length: 168 }, (_, k) => 16 + Math.sin(k * 0.5) * 4 + rng() * 4),
    limit: (k) => 24 + Math.sin(k * 0.6) * 4,
    growth: 0.0009,
  })
  return { ledge, ground }
}
