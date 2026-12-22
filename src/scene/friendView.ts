import { BOARD_TOP } from '../layout/stage.ts'
import type { Rewards } from './rewards.ts'
import { draw, show, svgGroup } from './svg.ts'

/** Uses the snowball gradient that the snowman's artwork defines. */
const ARTWORK = `
  <ellipse cx="0" cy="-20" rx="25" ry="21" fill="url(#scene-snowball)"/><circle cy="-50" r="18" fill="url(#scene-snowball)"/>
  <path d="M-18-55Q0-86 18-55Q0-63-18-55z" fill="#17a398"/>
  <circle cx="-6" cy="-51" r="2.6" fill="#2b2857"/><circle cx="7" cy="-51" r="2.6" fill="#2b2857"/>
  <path d="M0-48l13 4l-13 2z" fill="#ff9147"/><path d="M-6-40q6 5 12 0" stroke="#2b2857" stroke-width="2.4" fill="none" stroke-linecap="round"/>`

/** The small friend who joins the snowman when the puzzle is solved. */
export function createFriendView(rewards: Rewards, x: number) {
  const element = svgGroup(ARTWORK, 'friend')

  return {
    element,
    draw() {
      const { visible, hop, scale } = rewards.friend()
      show(element, visible)
      draw(
        element,
        'transform',
        `translate(${String(x)} ${(BOARD_TOP - 10 - hop).toFixed(2)}) scale(${scale.toFixed(3)})`,
      )
    },
  }
}
