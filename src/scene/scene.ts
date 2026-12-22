import { createRng } from '../engine/rng.ts'
import { BOARD_TOP, FLOOR, type Point, STAGE_HEIGHT, STAGE_WIDTH } from '../layout/stage.ts'
import { createBackdrop } from './backdrop.ts'
import { createClock } from './clock.ts'
import { createParticles } from './particles.ts'
import { createPlow } from './plow.ts'
import { createPlowView } from './plowView.ts'
import { createSnowfall } from './snowfall.ts'
import { createSnowfield } from './snowfield.ts'
import { createSnowman } from './snowman.ts'
import { createSnowmanView } from './snowmanView.ts'
import { draw, svgElement } from './svg.ts'

export interface Scene {
  lookAt: (point: Point) => void
  /** Reports player input, so the snowman stays awake. */
  wake: () => void
  setMayDoze: (mayDoze: boolean) => void
  /** Calm scenes show the same states without movement. */
  setCalm: (calm: boolean) => void
  advance: (ms: number) => void
  destroy: () => void
}

/** Draws the scene into `host`. It knows nothing about the game and does not start by itself. */
export function createScene(host: HTMLElement): Scene {
  const clock = createClock()
  const { ledge, ground } = createSnow()

  const backdrop = createBackdrop(clock)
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

  const snowman = createSnowman(clock)
  const plow = createPlow({ clock, snow: ground, puff: particles.puff })
  const snowmanView = createSnowmanView(snowman, clock)
  const plowView = createPlowView(plow, clock)

  front.append(ledgeSnow, groundEdge, groundSnow, snowmanView.element, plowView.element, loose)
  host.append(backdrop.element, snowfall.element, front)

  function drawAll() {
    draw(ledgeSnow, 'd', ledge.outline(BOARD_TOP + 4))
    draw(groundSnow, 'd', ground.outline(FLOOR))
    backdrop.draw()
    snowmanView.draw()
    plowView.draw()
  }
  drawAll()

  return {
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
