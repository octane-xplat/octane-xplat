import type { CornerOptions } from './props'

type Surface = { readonly _view: unknown }
type Setter = (surface: Surface, options: CornerOptions | null) => void

/** Avoid restarting native surface work on every layout event. */
export function createMasonSurfaceOwner(set: Setter) {
  const applied = new WeakMap<Surface, { view: unknown; key: string }>()

  return {
    update(surface: Surface, options: CornerOptions | null) {
      if (!surface._view) {
        return
      }
      const key = JSON.stringify(options)
      const previous = applied.get(surface)
      if (previous?.view === surface._view && previous.key === key) {
        return
      }
      set(surface, options)
      applied.set(surface, { view: surface._view, key })
    },
    dispose(surface: Surface) {
      if (surface._view && applied.get(surface)?.view === surface._view) {
        set(surface, null)
      }
      applied.delete(surface)
    },
  }
}
