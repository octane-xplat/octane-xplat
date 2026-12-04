export { measureLayout } from './layout-measure.ts'
export type { LayoutSurface } from './layout-measure.ts'
export type { LayoutRequest, LayoutSnapshot } from './layout-evidence.ts'
import type { LayoutSurface } from './layout-measure.ts'

export function createLayoutSurface(_source: unknown): LayoutSurface {
  throw new Error('Layout measurement is available in web and macOS apps')
}
