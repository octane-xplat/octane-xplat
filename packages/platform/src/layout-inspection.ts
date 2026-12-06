import type {
  LayoutFrame,
  LayoutIssue,
  LayoutProfile,
  LayoutRequest,
  LayoutSnapshot,
} from './layout-evidence.ts'

/** Experimental inspection of selected descendants in one mounted surface. */
export interface LayoutInspectionRequest extends Omit<LayoutRequest, 'facets'> {
  /** App-owned name for this coordinate root, including separately mounted overlays. */
  readonly surfaceId: string
  /** Resolved CSS property names. AppKit supports a subset. */
  readonly properties: readonly string[]
  /** Additional readbacks. Geometry is always included. */
  readonly include?: readonly ('text' | 'surface')[]
  /** Include an ordinary snapshot sampled with the inspection. */
  readonly snapshotFacets?: LayoutRequest['facets']
}

/** A quantity with its producer, or the reason that the quantity is unavailable. */
export type LayoutEvidence<T> =
  | { readonly status: 'observed'; readonly source: string; readonly value: T }
  | { readonly status: 'unavailable'; readonly reason: string }

/** Values retain the provider's serialization and units. */
export type LayoutStyleValue = string | number | { readonly value: number; readonly unit: string }

/** Structured readback of one matched subject. */
export interface LayoutInspectionNode {
  readonly geometry: {
    /** Same box and space as the ordinary snapshot's frame. */
    readonly layout: LayoutEvidence<LayoutFrame>
    /** Physical AppKit host frame in the surface space, when available. */
    readonly host?: LayoutEvidence<LayoutFrame>
  }
  readonly resolved: Readonly<Record<string, LayoutEvidence<LayoutStyleValue>>>
  /** Input retained by the layout binding, where exposed. */
  readonly applied?: Readonly<Record<string, LayoutEvidence<LayoutStyleValue | null>>>
  readonly text?: {
    readonly controlFont?: LayoutEvidence<LayoutInspectionFont>
    /** Attributed inputs to the native control, with UTF-16 offsets. */
    readonly runs?: LayoutEvidence<readonly LayoutInspectionRun[]>
    /** Browser text fragment boxes in the surface space. */
    readonly fragments?: LayoutEvidence<readonly LayoutFrame[]>
    /** Native cell title rectangle in the surface space. */
    readonly titleBounds?: LayoutEvidence<LayoutFrame>
    readonly actualFonts: LayoutEvidence<never>
    readonly baselines: LayoutEvidence<never>
    readonly truncated?: boolean
  }
  readonly surface?: LayoutEvidence<readonly LayoutInspectionPart[]>
  /** The sampled ancestor chain ended at the inspection depth limit. */
  readonly surfaceTruncated?: boolean
}

/** Font attributes read from a native control or attributed string. */
export interface LayoutInspectionFont {
  readonly family: string
  readonly face: string
  /** Size in AppKit points. */
  readonly size: number
  /** NSFontManager weight, in its native scale. */
  readonly nativeWeight: number
}

/** A contiguous span of matching attributed font and kern values. */
export interface LayoutInspectionRun {
  readonly start: number
  readonly end: number
  readonly font: LayoutInspectionFont | null
  readonly kern: number | null
}

/** One renderer-owned paint input or clipping ancestor. */
export interface LayoutInspectionPart {
  readonly role: 'host' | 'panel-shell' | 'backdrop' | 'viewport-clip' | 'ancestor' | 'editor'
  readonly depth?: number
  readonly kind: string
  /** Host bounds in the surface coordinate space. Omitted for browser pseudo-elements. */
  readonly boundsInSurface?: LayoutFrame
  /** Native layer model bounds in layer-local points. */
  readonly layerBounds?: LayoutFrame
  readonly properties: Readonly<Record<string, string | number | boolean | null>>
}

/** Experimental serializable readback. Layout comparison accepts the optional snapshot. */
export interface LayoutInspection {
  readonly format: 'layout-inspection'
  readonly schema: 1
  readonly surfaceId: string
  readonly units: 'css-px' | 'pt' | null
  readonly scenario: string
  readonly checkpoint: string
  readonly fixture: string
  readonly source: LayoutRequest['source']
  readonly profile: LayoutProfile | null
  readonly fontStatus?: 'loading' | 'loaded'
  readonly nodes: Readonly<Record<string, LayoutInspectionNode>>
  readonly issues: readonly LayoutIssue[]
  readonly layoutSnapshot?: LayoutSnapshot
}

export function observed<T>(source: string, value: T): LayoutEvidence<T> {
  return { status: 'observed', source, value }
}

export function unavailable(reason: string): LayoutEvidence<never> {
  return { status: 'unavailable', reason }
}
