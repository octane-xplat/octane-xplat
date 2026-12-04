import { isLayoutSize, layoutFacets } from './layout-evidence.ts'
import type { LayoutIssue, LayoutRequest, LayoutSample, LayoutSnapshot } from './layout-evidence.ts'

declare const layoutSurfaceBrand: unique symbol

/** The live UI and coordinate root associated with a test measurement. */
export interface LayoutSurface {
  readonly [layoutSurfaceBrand]: true
}

const readers = new WeakMap<LayoutSurface, (request: LayoutRequest) => LayoutSample>()

export function bindLayoutSurface(reader: (request: LayoutRequest) => LayoutSample): LayoutSurface {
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

  const snapshot = (sample: LayoutSample, issues: readonly LayoutIssue[]): LayoutSnapshot => ({
    schema: 1,
    scenario,
    checkpoint,
    fixture,
    source,
    ...sample,
    issues,
  })

  const deadline = performance.now() + timeoutMs
  let previous: string | undefined
  for (;;) {
    const sample = read(request)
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
      return snapshot(sample, issues)
    }

    const remaining = deadline - performance.now()
    if (remaining <= 0) {
      return snapshot(
        sample,
        issues.length
          ? issues
          : [
              {
                code: 'unstable',
                message: 'Layout did not settle before the measurement deadline',
              },
            ],
      )
    }
    previous = current
    await new Promise<void>((resolve) => setTimeout(resolve, Math.min(32, remaining)))
  }
}
