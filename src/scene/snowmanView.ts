import { BOARD_TOP } from '../layout/stage.ts'
import type { Clock } from './clock.ts'
import type { Rewards } from './rewards.ts'
import type { Snowman, SnowmanPose } from './snowman.ts'
import { draw, part, show, svgElement, svgGroup } from './svg.ts'

const MITTEN =
  '<path d="M-12-14q-4-22 12-22t12 20q8-8 10 0t-10 12v8h-22z" fill="#e4503f"/><path d="M-13-4h26" stroke="#fff1cf" stroke-width="7" stroke-linecap="round"/>'

/** Gifts are numbered in the order they are earned. */
const ARTWORK = `
  <defs><radialGradient id="scene-snowball" cx=".34" cy=".3" r=".85"><stop stop-color="#fffaf4"/><stop offset=".55" stop-color="#eceeff"/><stop offset="1" stop-color="#9aa5ec"/></radialGradient></defs>
  <ellipse cx="0" cy="-2" rx="66" ry="8" fill="#5963bb" opacity=".35"/>
  <g data-part="left-arm"><path d="M0 0L-46-26M-34-19l-4-18M-40-22l-20 2" stroke="#6b4038" stroke-width="7" stroke-linecap="round" fill="none"/><g transform="translate(-50 -26) rotate(-60)"><g data-part="gift-4">${MITTEN}</g></g></g>
  <ellipse cx="0" cy="-52" rx="64" ry="55" fill="url(#scene-snowball)"/>
  <g fill="#3a3568"><circle data-part="gift-1" cx="4" cy="-72" r="6"/><circle data-part="gift-2" cx="6" cy="-50" r="6"/><circle data-part="gift-3" cx="4" cy="-28" r="6"/></g>
  <g data-part="right-arm"><path d="M0 0L48-24M36-18l6-18M42-21l20 4" stroke="#6b4038" stroke-width="7" stroke-linecap="round" fill="none"/><g transform="translate(50 -24) rotate(60)"><g data-part="gift-5">${MITTEN}</g></g><circle data-part="ball" cx="58" cy="-34" r="0" fill="#fff"/></g>
  <g data-part="head">
    <circle r="43" fill="url(#scene-snowball)"/>
    <g data-part="face">
      <g data-part="eyes" fill="#2b2857"><ellipse cx="-14" cy="-5" rx="5.5" ry="7.5"/><ellipse cx="16" cy="-5" rx="5.5" ry="7.5"/><circle cx="-12" cy="-8" r="2" fill="#fff"/><circle cx="18" cy="-8" r="2" fill="#fff"/></g>
      <path data-part="lids" d="M-21-4q7 6 14 0M9-4q7 6 14 0" stroke="#2b2857" stroke-width="4" stroke-linecap="round" fill="none"/>
      <ellipse cx="-25" cy="9" rx="7" ry="4.5" fill="#ffaca0" opacity=".75"/><ellipse cx="27" cy="9" rx="7" ry="4.5" fill="#ffaca0" opacity=".75"/>
      <path data-part="mouth" stroke="#2b2857" stroke-width="3.6" stroke-linecap="round" fill="none"/>
      <path d="M-1 0q19 0 27 8q-15 5-27 2q-6-5 0-10z" fill="#ff9147"/><path d="M8 2l2 5M15 4l1 4" stroke="#d96a2c" stroke-width="2" stroke-linecap="round"/>
    </g>
    <g data-part="gift-6"><path d="M-42-16Q-44-60 0-62Q44-60 42-16Q0-30-42-16z" fill="#e7a93a"/><path d="M-22-57Q-26-38-24-24M0-62V-26M22-57Q26-38 24-24" stroke="#c98a22" stroke-width="4" fill="none"/><path d="M-46-13Q0-32 46-13L44-27Q0-46-44-27z" fill="#fff1cf"/></g>
    <circle data-part="gift-7" cy="-66" r="14" fill="#fff1cf"/>
  </g>
  <g data-part="gift-0"><path d="M-42-94Q0-76 42-94L45-80Q0-60-45-80z" fill="#17a398"/><g data-part="tail"><path d="M0 0l22 0l6 44l-22 4z" fill="#0f8a83"/><path d="M4 28l23-3M5 37l23-3" stroke="#aef0dc" stroke-width="4"/></g></g>`

const MOUTHS: Record<SnowmanPose['mouth'], string> = {
  smile: 'M-10 18q12 9 24 0',
  happy: 'M-13 16q15 17 30 0',
  sad: 'M-9 24q11-9 22 0',
  surprised: 'M-3 21a5 6 0 1 0 10 0a5 6 0 1 0-10 0',
  asleep: 'M-3 21q5 3 10 0',
}

export function createSnowmanView(
  snowman: Snowman,
  rewards: Rewards,
  clock: Clock,
  { onPoke, onWoken }: { onPoke: () => void; onWoken: () => void },
) {
  const element = svgElement('g')
  const body = svgGroup(ARTWORK, 'snowman')
  body.addEventListener('pointerdown', () => {
    onPoke()
    if (snowman.poke()) onWoken()
  })

  const sleep = svgElement('g', { fill: '#fff', 'font-weight': 800 })
  const letters = [0, 1, 2].map(() => {
    const letter = svgElement('text')
    letter.textContent = 'z'
    return letter
  })
  sleep.append(...letters)
  element.append(body, sleep)

  const head = part(body, 'head')
  const face = part(body, 'face')
  const eyes = part(body, 'eyes')
  const lids = part(body, 'lids')
  const mouth = part(body, 'mouth')
  const leftArm = part(body, 'left-arm')
  const rightArm = part(body, 'right-arm')
  const ball = part(body, 'ball')

  const tail = part(body, 'tail')
  const gifts = rewards.gifts().map((_, index) => part(body, `gift-${String(index)}`))

  /** The hat and its pompom fall from higher up than the rest. */
  function drawGifts() {
    rewards.gifts().forEach((amount, index) => {
      const gift = gifts[index]
      if (!gift) return
      show(gift, amount > 0)
      draw(
        gift,
        'transform',
        `translate(0 ${((index >= 6 ? -50 : -22) * (1 - amount)).toFixed(1)})`,
      )
      draw(gift, 'opacity', amount.toFixed(2))
    })
    const sway = clock.calm ? 6 : 8 + Math.sin(clock.now / 480) * 6
    draw(tail, 'transform', `translate(-34 -84) rotate(${sway.toFixed(2)})`)
  }

  function drawSleep(asleep: boolean) {
    show(sleep, asleep)
    if (!asleep) return
    letters.forEach((letter, index) => {
      const t = clock.calm ? (index + 1) / 4 : (clock.now / 2600 + index / 3) % 1
      draw(letter, 'x', (snowman.x + 52 + t * 42 + Math.sin(t * 7) * 7).toFixed(1))
      draw(letter, 'y', (BOARD_TOP - 160 - t * 76).toFixed(1))
      draw(letter, 'font-size', (18 + t * 20).toFixed(1))
      draw(letter, 'opacity', Math.sin(t * Math.PI).toFixed(2))
    })
  }

  return {
    element,
    draw() {
      const pose = snowman.pose()
      const { look, doze, breath } = pose
      const wide = pose.eyes === 'wide'
      const cheer = pose.mouth === 'happy' ? 38 : 0

      draw(
        body,
        'transform',
        `translate(${String(snowman.x)} ${(BOARD_TOP - 8 - pose.hop).toFixed(2)}) rotate(${pose.lean.toFixed(2)}) scale(${(1 + pose.squash - breath * 0.006).toFixed(4)} ${(1 - pose.squash + breath * 0.01).toFixed(4)})`,
      )
      draw(
        head,
        'transform',
        `translate(${(look.x * 7 + doze * 7).toFixed(2)} ${(-128 + look.y * 5 + doze * 9).toFixed(2)}) rotate(${(look.x * 6 + doze * 15).toFixed(2)})`,
      )
      draw(face, 'transform', `translate(${(look.x * 8).toFixed(2)} ${(look.y * 5).toFixed(2)})`)

      const armAngle = doze * 38 + breath * 2 - cheer
      draw(rightArm, 'transform', `translate(50 -66) rotate(${(armAngle + pose.arm).toFixed(2)})`)
      draw(
        leftArm,
        'transform',
        `translate(-50 -66) rotate(${(-armAngle - (wide ? 28 : 0)).toFixed(2)})`,
      )
      draw(ball, 'r', (pose.ball * 13).toFixed(1))

      const eyesOpen = wide || pose.eyes === 'open'
      show(eyes, eyesOpen)
      draw(eyes, 'transform', wide ? 'translate(1 -5) scale(1.28) translate(-1 5)' : '')
      show(lids, !eyesOpen)
      // Happy eyes are the closed lids, upside down.
      draw(lids, 'transform', pose.eyes === 'happy' ? 'translate(0 -9) scale(1 -1)' : '')
      draw(mouth, 'd', MOUTHS[pose.mouth])
      drawGifts()
      drawSleep(pose.mouth === 'asleep')
    },
  }
}
