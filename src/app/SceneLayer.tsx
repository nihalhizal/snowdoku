import { useEffect, useRef } from 'react'
import type { GameStore } from '../game/store.ts'
import type { SettingsStore } from '../settings/settings.ts'
import { connectScene } from './connectScene.ts'

/** Hands an empty element to the scene. React never renders what is inside it. */
export function SceneLayer({ store, settings }: { store: GameStore; settings: SettingsStore }) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(
    () => (host.current ? connectScene(host.current, store, settings) : undefined),
    [store, settings],
  )

  // Decoration only: everything the scene shows is also said in text.
  return <div ref={host} className="scene" aria-hidden="true" />
}
