import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Testing Library only cleans up by itself when Vitest globals are enabled.
afterEach(cleanup)

// jsdom has none of these.
Element.prototype.animate = vi.fn()
Element.prototype.getAnimations = () => []
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
  this.dispatchEvent(new Event('close'))
}
HTMLCanvasElement.prototype.getContext = () => null
window.matchMedia = (query) =>
  Object.assign(new EventTarget(), {
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }) as MediaQueryList
