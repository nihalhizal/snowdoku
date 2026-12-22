import { svgElement } from './svg.ts'

export type Puff = (options: { x: number; y: number; count: number; speed: number }) => void

export interface Particles {
  puff: Puff
  advance: (ms: number) => void
  clear: () => void
}

interface Particle {
  element: SVGCircleElement
  x: number
  y: number
  vx: number
  vy: number
  age: number
  lifetime: number
}

const GRAVITY = 0.0009

/** Short bursts of loose snow. */
export function createParticles(layer: SVGGElement): Particles {
  const particles = new Set<Particle>()

  return {
    puff({ x, y, count, speed }) {
      for (let index = 0; index < count; index++) {
        const element = svgElement('circle', {
          r: 3 + Math.random() * 7,
          fill: index % 3 ? '#fff' : '#c9d1ff',
        })
        layer.append(element)
        const angle = -Math.PI * Math.random()
        particles.add({
          element,
          x,
          y,
          vx: Math.cos(angle) * speed * (0.4 + Math.random()),
          vy: Math.sin(angle) * speed * (0.4 + Math.random()),
          age: 0,
          lifetime: 480 + Math.random() * 320,
        })
      }
    },
    advance(ms) {
      for (const particle of particles) {
        particle.age += ms
        if (particle.age >= particle.lifetime) {
          particle.element.remove()
          particles.delete(particle)
          continue
        }
        particle.vy += ms * GRAVITY
        particle.x += particle.vx * ms
        particle.y += particle.vy * ms
        particle.element.setAttribute('cx', particle.x.toFixed(1))
        particle.element.setAttribute('cy', particle.y.toFixed(1))
        particle.element.setAttribute('opacity', (1 - particle.age / particle.lifetime).toFixed(2))
      }
    },
    clear() {
      particles.clear()
      layer.replaceChildren()
    },
  }
}
