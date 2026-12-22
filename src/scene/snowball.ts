import type { Point } from '../layout/stage.ts'
import type { Clock } from './clock.ts'
import { lerp } from './math.ts'
import type { Puff } from './particles.ts'
import { svgElement } from './svg.ts'

export type Launch = (from: Point, to: Point, onLand: () => void) => () => void

/** Snowballs in flight. A cancelled one falls apart where it is. */
export function createLauncher(layer: SVGGElement, clock: Clock, puff: Puff): Launch {
  return (from, to, onLand) => {
    const element = svgElement('circle', {
      class: 'snowball',
      r: 14,
      fill: 'url(#scene-snowball)',
      cx: from.x,
      cy: from.y,
    })
    layer.append(element)

    const rise = 60 + Math.abs(from.x - to.x) * 0.12
    const duration = 360 + Math.hypot(from.x - to.x, from.y - to.y) * 0.22
    let position = from
    let flying = true
    const cancel = clock.tween(duration, (p) => {
      position = {
        x: lerp(from.x, to.x, p),
        y: lerp(from.y, to.y, p * p * 0.6 + p * 0.4) - rise * 4 * p * (1 - p),
      }
      element.setAttribute('cx', position.x.toFixed(1))
      element.setAttribute('cy', position.y.toFixed(1))
      if (p < 1) return
      flying = false
      element.remove()
      puff({ ...to, count: 14, speed: 0.22 })
      onLand()
    })

    return () => {
      if (!flying) return
      flying = false
      cancel()
      element.remove()
      puff({ ...position, count: 6, speed: 0.1 })
    }
  }
}
