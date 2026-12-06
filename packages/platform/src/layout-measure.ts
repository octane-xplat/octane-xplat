import { isLayoutSize, layoutFacets } from './layout-evidence.ts'
import type { LayoutIssue, LayoutRequest, LayoutSample, LayoutSnapshot } from './layout-evidence.ts'

import type {
  LayoutInspection,
  LayoutInspectionNode,
  LayoutInspectionRequest,
} from './layout-inspection.ts'

declare const layoutSurfaceBrand: unique symbol

/** The live UI and coordinate root associated with a test measurement. */
export interface LayoutSurface {
  readonly [layoutSurfaceBrand]: true
}

interface SurfaceSample extends LayoutSample {
  readonly inspection?: Readonly<Record<string, LayoutInspectionNode>>
  readonly fontStatus?: LayoutInspection['fontStatus']
}

type SurfaceReader = (request: LayoutRequest, inspection?: LayoutInspectionRequest) => SurfaceSample

const readers = new WeakMap<LayoutSurface, SurfaceReader>()

export function bindLayoutSurface(reader: SurfaceReader): LayoutSurface {
  // The private map brands this otherwise property-free handle at runtime.
  const surface = Object.freeze({}) as LayoutSurface
  readers.set(surface, reader)
  return surface
}

/** Measure a settled sample of the requested nodes in a running web or macOS app. */
export async function measureLayout(
  surface: LayoutSurface,
  request: LayoutRequest,
): Promise<LayoutSnapshot> {
  const { sample, issues } = await settle(surface, request)
  return snapshot(request, sample, issues)
}

/**
 * Experimentally inspect resolved style, geometry, and selected renderer state.
 * Use a mounted web or macOS surface after app and font readiness. The result
 * records evidence gaps. Browser font selection requires an external CDP reader.
 */
export async function inspectLayout(
  surface: LayoutSurface,
  request: LayoutInspectionRequest,
): Promise<LayoutInspection> {
  if (
    !request.surfaceId?.trim() ||
    Object.keys(request.targets).length > 32 ||
    !Array.isArray(request.properties) ||
    request.properties.length > 32 ||
    request.properties.some(
      (name) => typeof name !== 'string' || !/^(?:--)?[a-z][\w-]{0,79}$/i.test(name),
    ) ||
    request.include?.some((part) => part !== 'text' && part !== 'surface')
  ) {
    throw new TypeError(
      'Expected a surface ID, up to 32 targets and CSS properties, and valid inspection sections',
    )
  }
  const layoutRequest = {
    ...request,
    facets: request.snapshotFacets ?? ['frame'],
  } satisfies LayoutRequest
  const { sample, issues } = await settle(surface, layoutRequest, request)
  return {
    format: 'layout-inspection',
    schema: 1,
    surfaceId: request.surfaceId,
    units:
      sample.profile && (sample.profile.renderer === 'nativescript-core/appkit' ? 'pt' : 'css-px'),
    scenario: request.scenario,
    checkpoint: request.checkpoint,
    fixture: request.fixture,
    source: request.source,
    profile: sample.profile,
    fontStatus: sample.fontStatus,
    nodes: sample.inspection ?? {},
    issues,
    layoutSnapshot: request.snapshotFacets ? snapshot(layoutRequest, sample, issues) : undefined,
  }
}

function snapshot(
  request: LayoutRequest,
  sample: LayoutSample,
  issues: readonly LayoutIssue[],
): LayoutSnapshot {
  const { scenario, checkpoint, fixture, source } = request
  return {
    schema: 1,
    scenario,
    checkpoint,
    fixture,
    source,
    profile: sample.profile,
    nodes: sample.nodes,
    issues,
  }
}

async function settle(
  surface: LayoutSurface,
  request: LayoutRequest,
  inspection?: LayoutInspectionRequest,
): Promise<{ sample: SurfaceSample; issues: readonly LayoutIssue[] }> {
  const read = readers.get(surface)
  if (!read) {
    throw new TypeError('Expected a surface from createLayoutSurface')
  }

  const { scenario, checkpoint, fixture, source, contentSize, timeoutMs = 2000 } = request
  const targets = Object.entries(request.targets)
  if (
    !scenario ||
    !checkpoint ||
    !fixture ||
    !source.revision ||
    !source.build ||
    !isLayoutSize(contentSize) ||
    contentSize.width === 0 ||
    contentSize.height === 0 ||
    !Number.isFinite(timeoutMs) ||
    timeoutMs <= 0 ||
    !targets.length ||
    targets.some(([name, selector]) => !name || typeof selector !== 'string' || !selector.trim()) ||
    !request.facets.length ||
    request.facets.some((facet) => !layoutFacets.includes(facet))
  ) {
    throw new TypeError(
      'Expected a scenario, checkpoint, fixture, build, positive content size and timeout, targets, and valid facets',
    )
  }

  const deadline = performance.now() + timeoutMs
  let previous: string | undefined
  for (;;) {
    const sample = read(request, inspection)
    const issues = [...sample.issues]
    const actualSize = sample.profile?.contentSize
    if (
      actualSize &&
      (actualSize.width !== contentSize.width || actualSize.height !== contentSize.height)
    ) {
      issues.push({
        code: 'content-size',
        message: `Expected ${contentSize.width} × ${contentSize.height}, measured ${actualSize.width} × ${actualSize.height}`,
      })
    }
    for (const [node, sampleNode] of Object.entries(sample.nodes)) {
      for (const facet of request.facets) {
        if (sampleNode.reading[facet] === undefined) {
          issues.push({
            code: 'unsupported',
            node,
            facet,
            message: `No ${facet} reading for ${node}`,
          })
        }
      }
    }

    const current = JSON.stringify({ ...sample, issues })
    if (
      current === previous &&
      !issues.some(
        ({ code }) => code === 'missing' || code === 'unavailable' || code === 'content-size',
      )
    ) {
      return { sample, issues }
    }

    const remaining = deadline - performance.now()
    if (remaining <= 0) {
      if (!issues.length || (inspection && current !== previous)) {
        issues.push({
          code: 'unstable',
          message: 'Layout did not settle before the measurement deadline',
        })
      }
      return { sample, issues }
    }
    previous = current
    await new Promise<void>((resolve) => setTimeout(resolve, Math.min(32, remaining)))
  }
}
