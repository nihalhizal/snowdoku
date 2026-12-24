import type { Clock } from './clock.ts'
import type { Plow } from './plow.ts'
import { draw, part, svgElement, svgGroup } from './svg.ts'

const WHEELS = [-44, -21, 2, 25]
const SCALE = 0.86

const ARTWORK = `
  <rect x="-75" y="-96" width="165" height="130" fill="transparent"/>
  <path data-part="pile" fill="#fff"/><ellipse cx="0" cy="0" rx="62" ry="6" fill="#5963bb" opacity=".3"/>
  <rect x="-58" y="-24" width="96" height="24" rx="12" fill="#2c2a5c"/>
  <g data-part="wheels" fill="#aab2ee"></g>
  <path d="M-56-24V-42Q-56-52-46-52H36Q44-52 44-42V-24z" fill="#e4503f"/><path d="M-56-32H44" stroke="#ffd391" stroke-width="5"/>
  <path d="M-44-52V-86Q-44-94-36-94H-2Q5-94 8-87L18-52z" fill="#fff1dc"/><path d="M-36-56V-80Q-36-86-30-86H-4Q0-86 2-82L10-56z" fill="#5b6bd0"/>
  <g data-part="bird"><ellipse cx="-13" cy="-62" rx="13" ry="14" fill="#7a4a3f"/><ellipse cx="-9" cy="-57" rx="9" ry="9" fill="#ff9147"/><circle cx="-6" cy="-67" r="2.6" fill="#1f1c45"/><path d="M0-66l9 3l-9 3z" fill="#ffd391"/><path d="M-24-69Q-20-82-9-78L-5-72Q-15-75-24-69z" fill="#17a398"/></g>
  <path d="M-36-56V-58H10V-56z" fill="#e4503f"/><path d="M-50-92q3-12 26-11t30 8q3 5-2 5h-50q-4 0-4-2z" fill="var(--color-snow)"/><circle cx="38" cy="-43" r="6" fill="#fff4b8"/><rect x="24" y="-70" width="8" height="20" rx="3" fill="#2c2a5c"/>
  <path d="M42-20L58-12" stroke="#2c2a5c" stroke-width="7"/><path d="M56-46Q72-24 62 0H74Q84-26 66-48z" fill="#ffc64f"/>`

export function createPlowView(plow: Plow, clock: Clock) {
  const element = svgGroup(ARTWORK, 'plow')
  element.addEventListener('pointerdown', plow.boost)
  const pile = part(element, 'pile')
  const bird = part(element, 'bird')

  const spokes = WHEELS.map((x) => {
    const wheel = svgElement('g', { transform: `translate(${String(x)} -12)` })
    const spoke = svgElement('path', { d: 'M-6 0H6M0-6V6', stroke: '#2c2a5c', 'stroke-width': 3 })
    wheel.append(svgElement('circle', { r: 8.5 }), spoke)
    part(element, 'wheels').append(wheel)
    return spoke
  })

  return {
    element,
    draw() {
      const { x, y, direction, tilt, squash, pile: size, spin, busy } = plow.pose()
      draw(
        element,
        'transform',
        `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(tilt * direction).toFixed(2)}) scale(${(direction * SCALE * (1 + squash)).toFixed(4)} ${(SCALE * (1 - squash)).toFixed(4)})`,
      )
      // On the board it must not catch what is meant for a cell.
      draw(element, 'pointer-events', busy ? 'none' : 'auto')
      for (const spoke of spokes) draw(spoke, 'transform', `rotate(${spin.toFixed(1)})`)
      const bob = clock.calm ? 0 : Math.sin(clock.now / 170) * 1.2
      draw(bird, 'transform', `translate(0 ${bob.toFixed(2)})`)
      draw(pile, 'd', size > 0.03 ? pileOutline(size) : '')
    },
  }
}

const pileOutline = (size: number) => {
  const at = (value: number) => (value * size).toFixed(1)
  return `M58 0Q66 ${at(-52)} 80 ${at(-46)}Q${(84 + 34 * size).toFixed(1)} ${at(-40)} ${(84 + 58 * size).toFixed(1)} 0z`
}
