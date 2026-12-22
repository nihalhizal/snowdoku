const NAMESPACE = 'http://www.w3.org/2000/svg'

export function svgElement<Name extends keyof SVGElementTagNameMap>(
  name: Name,
  attributes: Record<string, string | number> = {},
): SVGElementTagNameMap[Name] {
  const element = document.createElementNS(NAMESPACE, name)
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value))
  return element
}

/** Builds a `<g>` from our own static artwork. */
export function svgGroup(artwork: string, className = ''): SVGGElement {
  const group = svgElement('g', { class: className })
  group.innerHTML = artwork
  return group
}

/** Finds a named part of the artwork, such as `data-part="head"`. */
export function part(root: SVGElement, name: string): SVGElement {
  const element = root.querySelector<SVGElement>(`[data-part="${name}"]`)
  if (!element) throw new Error(`The artwork has no part named "${name}"`)
  return element
}

/** Skips the write when nothing changed, so that still parts are not repainted. */
export function draw(element: SVGElement, name: string, value: string) {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value)
}

export const show = (element: SVGElement, visible: boolean) => {
  draw(element, 'visibility', visible ? 'visible' : 'hidden')
}
