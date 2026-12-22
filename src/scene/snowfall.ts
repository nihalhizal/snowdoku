import type { Clock } from './clock.ts'

interface Flake {
  x: number
  y: number
  radius: number
  phase: number
}

const MOST_FLAKES = 130

/** Snow falling over the whole window, behind the board. When calm, the flakes hang still. */
export function createSnowfall(clock: Clock) {
  const element = document.createElement('canvas')
  element.className = 'scene-snowfall'
  const context = element.getContext('2d')
  let width = 0
  let height = 0
  let flakes: Flake[] = []

  function drawFlakes() {
    if (!context) return
    context.clearRect(0, 0, width, height)
    context.fillStyle = '#fff'
    for (const { x, y, radius } of flakes) {
      context.globalAlpha = 0.35 + radius * 0.2
      context.beginPath()
      context.arc(x, y, radius, 0, Math.PI * 2)
      context.fill()
    }
  }

  function resize() {
    // On phones the height changes while scrolling. Keep the flakes then.
    if (window.innerWidth !== width) {
      flakes = Array.from({ length: Math.min(MOST_FLAKES, window.innerWidth >> 3) }, () => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        radius: 0.8 + Math.random() * 2.4,
        phase: Math.random() * 6,
      }))
    }
    width = window.innerWidth
    height = window.innerHeight
    const ratio = Math.min(2, window.devicePixelRatio)
    element.width = width * ratio
    element.height = height * ratio
    context?.setTransform(ratio, 0, 0, ratio, 0, 0)
    drawFlakes()
  }

  window.addEventListener('resize', resize)
  resize()

  return {
    element,
    advance(ms: number) {
      if (clock.calm) return
      for (const flake of flakes) {
        flake.y += ms * (0.012 + flake.radius * 0.013)
        flake.x += Math.sin(clock.now / 1400 + flake.phase) * 0.012 * ms
        if (flake.y > height + 5) {
          flake.y = -5
          flake.x = Math.random() * width
        }
      }
      drawFlakes()
    },
    destroy() {
      window.removeEventListener('resize', resize)
    },
  }
}
