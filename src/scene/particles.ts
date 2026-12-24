import { svgElement } from './svg.ts'

export type Puff = (options: { x: number; y: number; count: number; speed: number }) => void

/** A cloud from an exhaust pipe that drifts along with `vx`. */
export type Smoke = (options: { x: number; y: number; vx: number }) => void

export interface Particles {
  puff: Puff
  smoke: Smoke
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
  /** Added to the vertical speed every millisecond. */
  gravity: number
  radius: number
  /** Added to the radius every millisecond. */
  growth: number
  opacity: number
}

const GRAVITY = 0.0009

/** Short bursts of loose snow, and smoke. */
export function createParticles(layer: SVGGElement): Particles {
  const particles = new Set<Particle>()

  function add(fill: string, particle: Omit<Particle, 'element' | 'age'>) {
    const element = svgElement('circle', { r: particle.radius, fill })
    layer.append(element)
    particles.add({ ...particle, element, age: 0 })
  }

  return {
    puff({ x, y, count, speed }) {
      for (let index = 0; index < count; index++) {
        const angle = -Math.PI * Math.random()
        add(index % 3 ? '#fff' : '#c9d1ff', {
          x,
          y,
          vx: Math.cos(angle) * speed * (0.4 + Math.random()),
          vy: Math.sin(angle) * speed * (0.4 + Math.random()),
          lifetime: 480 + Math.random() * 320,
          gravity: GRAVITY,
          radius: 3 + Math.random() * 7,
          growth: 0,
          opacity: 1,
        })
      }
    },
    smoke({ x, y, vx }) {
      // The same color as the smoke of the cabin.
      add('#c9c6f7', {
        x,
        y,
        vx: vx * (0.6 + Math.random() * 0.8),
        vy: -0.02 - Math.random() * 0.04,
        lifetime: 700 + Math.random() * 400,
        gravity: -0.00003,
        radius: 5 + Math.random() * 4,
        growth: 0.022,
        opacity: 0.75,
      })
    },
    advance(ms) {
      for (const particle of particles) {
        particle.age += ms
        if (particle.age >= particle.lifetime) {
          particle.element.remove()
          particles.delete(particle)
          continue
        }
        particle.vy += ms * particle.gravity
        particle.x += particle.vx * ms
        particle.y += particle.vy * ms
        particle.element.setAttribute('cx', particle.x.toFixed(1))
        particle.element.setAttribute('cy', particle.y.toFixed(1))
        if (particle.growth > 0) {
          particle.radius += particle.growth * ms
          particle.element.setAttribute('r', particle.radius.toFixed(1))
        }
        const left = 1 - particle.age / particle.lifetime
        particle.element.setAttribute('opacity', (left * particle.opacity).toFixed(2))
      }
    },
    clear() {
      particles.clear()
      layer.replaceChildren()
    },
  }
}
