import { createRng, type Rng } from '../engine/rng.ts'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../layout/stage.ts'
import type { Clock } from './clock.ts'
import { lerp } from './math.ts'
import type { Rewards } from './rewards.ts'
import { draw, part, svgElement } from './svg.ts'

/** The seed of the approved mountains and trees. */
const LANDSCAPE_SEED = 11
const PINES = [
  -1400, -1180, -980, -760, -520, -430, -300, -190, -90, 420, 1060, 1150, 1290, 1400, 1560, 1790,
  1980, 2240, 2500,
]

const BULBS = 15
const TWINKLE = 3600
/** Slow enough to stay far from the three flashes per second that can be harmful. */
const BLINK = 900

/** Covers the cabin. The backdrop lies behind the page, so it cannot be touched itself. */
export const CABIN_OUTLINE = 'M38 205L205-22L372 205L316 214V264H94V214z'

/** Mountains, trees and the cabin behind the board. Only the smoke and the lights change. */
export function createBackdrop(clock: Clock, rewards: Rewards, onTwinkle: () => void) {
  const element = svgElement('svg', {
    class: 'scene-drawing scene-back',
    viewBox: `0 0 ${String(STAGE_WIDTH)} ${String(STAGE_HEIGHT)}`,
  })
  element.innerHTML = landscape(createRng(LANDSCAPE_SEED))

  const smoke = part(element, 'smoke')
  const clouds = [0, 1, 2, 3].map(() => svgElement('circle', { fill: '#c9c6f7' }))
  smoke.append(...clouds)

  const bulbs = [...element.querySelectorAll<SVGElement>('.cabin-bulb')]
  const dimmed = bulbs.map(() => 0)
  let cancelTwinkle = () => {}
  let heardUntil = 0

  const lights = [...element.querySelectorAll<SVGElement>('.cabin-light')]

  return {
    element,
    /** Every other light on the roof goes out while its neighbors shine, and back. */
    twinkle: () => {
      if (clock.calm) return
      // Touching again keeps the lights blinking, but does not start the tune on top of itself.
      if (clock.now >= heardUntil) {
        heardUntil = clock.now + TWINKLE
        onTwinkle()
      }
      const start = [...dimmed]
      cancelTwinkle()
      cancelTwinkle = clock.tween(TWINKLE, (p) => {
        // Fades in and out, so that touching again never makes the lights jump.
        const strength = Math.min(1, p * 10, (1 - p) * 10)
        const wave = Math.sin((p * TWINKLE * Math.PI * 2) / BLINK)
        dimmed.forEach((_, index) => {
          const target = ((index % 2 === 0 ? wave : -wave) + 1) / 2
          const settled = p < 0.1 ? lerp(start[index] ?? 0, target, strength) : target * strength
          dimmed[index] = settled
        })
      })
    },
    draw() {
      bulbs.forEach((bulb, index) => {
        draw(bulb, 'opacity', (1 - 0.85 * (dimmed[index] ?? 0)).toFixed(2))
      })
      for (const light of lights) draw(light, 'opacity', rewards.lights().toFixed(2))
      clouds.forEach((cloud, index) => {
        const t = clock.calm ? (index + 1) / 5 : (clock.now / 5200 + index / 4) % 1
        draw(cloud, 'cx', (277 + Math.sin(t * 5) * 12 + t * 26).toFixed(1))
        draw(cloud, 'cy', (-6 - t * 90).toFixed(1))
        draw(cloud, 'r', (7 + t * 18).toFixed(1))
        draw(cloud, 'opacity', (0.5 * Math.sin(t * Math.PI)).toFixed(2))
      })
    },
  }
}

function landscape(rng: Rng) {
  const farRidge = ridge(rng, 215, 175, 270, { lit: '#5a63bd', dark: '#343c8c', snow: '#b8bff8' })
  const nearRidge = ridge(rng, 235, 95, 190, { lit: '#474fa6', dark: '#2a327c', snow: '#949ee8' })
  const pines = PINES.map((x) => pine(x, 262, 95 + rng() * 70)).join('')

  return `
    <defs>
      <linearGradient id="scene-hill" gradientUnits="userSpaceOnUse" x1="0" y1="220" x2="0" y2="1500"><stop stop-color="#a7a5ee"/><stop offset=".2" stop-color="#7f86dc"/><stop offset="1" stop-color="#4a53a8"/></linearGradient>
      <radialGradient id="scene-glow"><stop stop-color="#ffb36b" stop-opacity=".75"/><stop offset="1" stop-color="#ff9f6b" stop-opacity="0"/></radialGradient>
      <radialGradient id="scene-lit-snow"><stop offset=".3" stop-color="#ffc3a8" stop-opacity=".95"/><stop offset="1" stop-color="#ffc3a8" stop-opacity="0"/></radialGradient>
      <linearGradient id="scene-wood" x1="0" x2="1"><stop stop-color="#a8593f"/><stop offset="1" stop-color="#6d3a4a"/></linearGradient>
    </defs>
    ${farRidge}${nearRidge}${pines}
    <path fill="url(#scene-hill)" d="M-1700 240Q-1300 262-900 250Q-620 205-330 248T60 238T430 246T800 236T1200 250T1900 230T3000 240V6000H-1700z"/>
    <ellipse cx="205" cy="225" rx="330" ry="150" fill="url(#scene-glow)"/>
    <ellipse cx="205" cy="268" rx="360" ry="46" fill="url(#scene-lit-snow)"/>
    ${pine(8, 272, 190, true)}${pine(404, 262, 130, true)}
    ${cabin()}`
}

interface RidgeColors {
  lit: string
  dark: string
  snow: string
}

function ridge(rng: Rng, y: number, height: number, width: number, colors: RidgeColors) {
  let peaks = ''
  let x = -1700
  while (x < 3000) {
    const w = width * (0.7 + rng() * 0.7)
    const h = height * (0.5 + rng() * 0.7)
    const top = x + w * (0.42 + rng() * 0.16)
    const base = y + 40
    peaks += `
      <path fill="${colors.dark}" d="M${n(x - 40)} ${n(base)}L${n(top)} ${n(y - h)}L${n(x + w + 40)} ${n(base)}z"/>
      <path fill="${colors.lit}" d="M${n(x - 40)} ${n(base)}L${n(top)} ${n(y - h)}L${n(top + w * 0.06)} ${n(y - h * 0.55)}L${n(top - w * 0.05)} ${n(y - h * 0.3)}L${n(top + w * 0.08)} ${n(base)}z"/>
      <path fill="${colors.snow}" d="M${n(top)} ${n(y - h)}L${n(top - w * 0.2)} ${n(y - h * 0.55)}L${n(top - w * 0.1)} ${n(y - h * 0.6)}L${n(top - w * 0.05)} ${n(y - h * 0.44)}L${n(top + w * 0.03)} ${n(y - h * 0.6)}L${n(top + w * 0.1)} ${n(y - h * 0.5)}L${n(top + w * 0.17)} ${n(y - h * 0.6)}z"/>`
    x += w * 0.72
  }
  return peaks
}

function pine(x: number, y: number, h: number, nearCabin = false) {
  const snow = nearCabin ? '#ffc9b0' : '#a9b4f5'
  const layers = [0, 1, 2, 3].map((k) => {
    const w = h * (0.3 - k * 0.06)
    const b = y - h * (0.12 + k * 0.2)
    const t = b - h * 0.34
    return `
      <path fill="#1c2358" d="M${n(x - w)} ${n(b)}Q${n(x - w * 0.4)} ${n(b - h * 0.1)} ${n(x)} ${n(t)}Q${n(x + w * 0.4)} ${n(b - h * 0.1)} ${n(x + w)} ${n(b)}Q${n(x + w * 0.5)} ${n(b + h * 0.045)} ${n(x + w * 0.25)} ${n(b)}Q${n(x)} ${n(b + h * 0.06)} ${n(x - w * 0.3)} ${n(b)}Q${n(x - w * 0.6)} ${n(b + h * 0.045)} ${n(x - w)} ${n(b)}z"/>
      <path fill="${snow}" d="M${n(x - w)} ${n(b)}Q${n(x - w * 0.4)} ${n(b - h * 0.1)} ${n(x)} ${n(t)}Q${n(x + w * 0.1)} ${n(b - h * 0.16)} ${n(x + w * 0.05)} ${n(b - h * 0.1)}Q${n(x - w * 0.2)} ${n(b - h * 0.03)} ${n(x - w * 0.4)} ${n(b - h * 0.05)}Q${n(x - w * 0.7)} ${n(b)} ${n(x - w)} ${n(b)}z"/>`
  })
  return `<path fill="#1a1a45" d="M${n(x - h * 0.04)} ${n(y)}h${n(h * 0.08)}v${n(-h * 0.2)}h${n(-h * 0.08)}z"/>${layers.join('')}`
}

function cabin() {
  return `
    <path fill="url(#scene-wood)" d="M96 275V168L205 38L314 168V275z"/>
    <path stroke="#5a2f45" stroke-width="3" opacity=".6" d="M96 188H314M96 210H314M96 232H314M96 254H314M125 150H285M155 112H255"/>
    ${cabinWindow(118, 192, 66, 56, true)}${cabinWindow(222, 192, 66, 56)}${cabinWindow(182, 96, 46, 48)}
    <path fill="#7d86d8" d="M44 212Q36 196 50 180L190 8Q205-8 220 8L360 180Q374 196 366 212Q352 216 340 204L205 40L70 204Q58 216 44 212z"/>
    <path fill="#f6f2ff" d="M38 200Q32 186 46 170L188-4Q205-20 222-4L364 170Q378 186 370 200Q354 206 342 192L205 26L68 192Q54 206 38 200z"/>
    <path fill="#ffd0b5" d="M68 192L205 26L212 34L80 196Q72 202 68 192z"/>
    <path fill="#6d3a4a" d="M262 12h30v52l-30-34z"/><path fill="#f6f2ff" d="M256 14q2-14 21-13t21 13z"/>
    <g data-part="smoke"></g>
    ${lightString()}`
}

function cabinWindow(x: number, y: number, w: number, h: number, lit = false) {
  const light = `
    <rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="5" fill="#ffd06f"/>
    <rect x="${n(x)}" y="${n(y + h * 0.55)}" width="${n(w)}" height="${n(h * 0.45)}" rx="5" fill="#ffab55"/>`
  return `
    <rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="5" fill="#3b2c55"/>
    ${lit ? light : `<g class="cabin-light">${light}</g>`}
    <path d="M${n(x + w / 2)} ${n(y)}v${n(h)}M${n(x)} ${n(y + h / 2)}h${n(w)}" stroke="#51304a" stroke-width="5"/>
    <rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="5" fill="none" stroke="#51304a" stroke-width="6"/>
    <path fill="#f3f0ff" d="M${n(x - 7)} ${n(y + h + 3)}q4-12 ${n(w * 0.3)}-9t${n(w * 0.4)} 0t${n(w * 0.3 + 14)} 9z"/>`
}

/** Fifteen bulbs that sag a little along both slopes of the roof. */
function lightString() {
  const left = { x: 62, y: 196 }
  const ridgeTop = { x: 205, y: 18 }
  const right = { x: 348, y: 196 }

  return Array.from({ length: BULBS }, (_, k) => {
    const onLeft = k < 7
    const u = onLeft ? k / 7 : k / 7 - 1
    const [a, b] = onLeft ? [left, ridgeTop] : [ridgeTop, right]
    // Hangs inside the edge of the roof, except for the bulb at the very top.
    const inward = k === 7 ? 0 : onLeft ? 16 : -16
    const x = n(lerp(a.x, b.x, u) + inward)
    const y = n(lerp(a.y, b.y, u) + 27 + Math.sin(u * Math.PI * 3) * 3)
    return `<g class="cabin-bulb"><circle cx="${x}" cy="${y}" r="9" fill="#ffb25e" opacity=".35"/><circle cx="${x}" cy="${y}" r="4.5" fill="#ffe9b0"/></g>`
  }).join('')
}

/** Rounds coordinates, so the markup stays small. */
const n = (value: number) => String(Math.round(value * 10) / 10)
