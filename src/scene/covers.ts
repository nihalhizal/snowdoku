import { cellCenter } from '../layout/stage.ts'
import type { Clock } from './clock.ts'
import { easeOut } from './math.ts'
import type { Puff } from './particles.ts'
import { draw, part, svgGroup } from './svg.ts'

export interface Cover {
  /** Clears everything left of `x`. */
  sweepTo: (x: number) => void
  remove: () => void
}

export interface Covers {
  /** Snow falls on the cell. A settled cover is there from the start. */
  add: (cell: number, options?: { settled: boolean }) => Cover
  clear: () => void
}

/** Relative to the top left corner of a cell. The middle stays open, so the digit is readable. */
const SNOW = `
  <rect width="90" height="90" rx="15" fill="#dfe5ff" opacity=".22"/>
  <path fill="#fff" d="M-4 26Q-6-10 16-10Q30-20 48-11Q72-18 80-7Q97-2 94 20Q88 34 80 20Q72 8 62 16Q52 26 42 14Q30 4 22 20Q10 38-4 26z"/>
  <path fill="#fff" d="M0 90V74Q14 62 30 73T62 74T90 68V90z"/>
  <path fill="#b9c3fb" d="M4 90Q30 78 58 86T88 82V90z"/>`

let created = 0

export function createCovers(layer: SVGGElement, clock: Clock, puff: Puff): Covers {
  return {
    add(cell, { settled } = { settled: false }) {
      const center = cellCenter(cell)
      const left = center.x - 51
      const id = `scene-cover-${String(created++)}`
      const element = svgGroup(
        `<clipPath id="${id}"><rect data-part="window" x="${String(left)}" y="${String(center.y - 75)}" width="102" height="122"/></clipPath>
         <g clip-path="url(#${id})"><g data-part="snow">${SNOW}</g></g>`,
        'snow-cover',
      )
      const snow = part(element, 'snow')
      const opening = part(element, 'window')
      layer.append(element)

      const fallTo = (progress: number) => {
        const landed = easeOut(progress)
        const y = center.y - 45 - (1 - landed) * 34
        draw(snow, 'transform', `translate(${String(center.x - 45)} ${y.toFixed(1)})`)
        draw(snow, 'opacity', landed.toFixed(2))
      }
      let cancelFall = () => {}
      if (settled) fallTo(1)
      else {
        cancelFall = clock.tween(330, (p) => {
          fallTo(p)
          if (p === 1) puff({ x: center.x, y: center.y + 30, count: 5, speed: 0.09 })
        })
      }

      return {
        sweepTo(x) {
          draw(opening, 'x', x.toFixed(1))
          draw(opening, 'width', (left + 102 - x).toFixed(1))
        },
        remove() {
          cancelFall()
          element.remove()
        },
      }
    },
    clear() {
      layer.replaceChildren()
    },
  }
}
