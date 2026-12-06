export interface LayoutSize {
  readonly width: number
  readonly height: number
}

export interface LayoutFrame extends LayoutSize {
  readonly x: number
  readonly y: number
}

export type LayoutFacet = 'frame' | 'text' | 'value' | 'placeholder' | 'fontSize'

export interface LayoutSource {
  /** App revision or other source identity supplied by the caller. */
  readonly revision: string
  /** Identity of the loaded bundle or build. */
  readonly build: string
}

export interface LayoutRequest {
  readonly scenario: string
  readonly checkpoint: string
  /** Identifies the data, appearance, and other fixture inputs shared by both runs. */
  readonly fixture: string
  readonly source: LayoutSource
  readonly contentSize: LayoutSize
  /** Logical name to CSS selector (web) or rendered View id (macOS). */
  readonly targets: Readonly<Record<string, string>>
  readonly facets: readonly LayoutFacet[]
  readonly timeoutMs?: number
}

export interface LayoutReading {
  /** Top-left root-relative layout bounds. CSS border box in pixels on web, alignment rect in points on AppKit. */
  readonly frame?: LayoutFrame
  readonly text?: string
  readonly value?: string
  readonly placeholder?: string
  readonly fontSize?: number
}

export interface LayoutNode {
  readonly selector: string
  readonly kind: string
  readonly reading: LayoutReading
}

export interface LayoutProfile {
  readonly renderer: 'browser-dom' | 'nativescript-core/appkit'
  readonly runtime: string | null
  readonly contentSize: LayoutSize
  readonly scale: number
}

export interface LayoutIssue {
  readonly code:
    | 'unavailable'
    | 'missing'
    | 'ambiguous'
    | 'unsupported'
    | 'content-size'
    | 'unstable'
  readonly message: string
  readonly node?: string
  readonly facet?: LayoutFacet
}

export interface LayoutSample {
  readonly profile: LayoutProfile | null
  readonly nodes: Readonly<Record<string, LayoutNode>>
  readonly issues: readonly LayoutIssue[]
}

export interface LayoutSnapshot extends LayoutSample {
  readonly schema: 1
  readonly scenario: string
  readonly checkpoint: string
  readonly fixture: string
  readonly source: LayoutSource
}

export const layoutFacets: readonly LayoutFacet[] = [
  'frame',
  'text',
  'value',
  'placeholder',
  'fontSize',
]

export function isLayoutSize(value: unknown): value is LayoutSize {
  return (
    typeof value === 'object' &&
    value !== null &&
    'width' in value &&
    typeof value.width === 'number' &&
    Number.isFinite(value.width) &&
    value.width >= 0 &&
    'height' in value &&
    typeof value.height === 'number' &&
    Number.isFinite(value.height) &&
    value.height >= 0
  )
}
