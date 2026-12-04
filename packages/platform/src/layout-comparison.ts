import { isLayoutSize, layoutFacets } from './layout-evidence.ts'
import type { LayoutFacet, LayoutFrame, LayoutSnapshot } from './layout-evidence.ts'

export type { LayoutSnapshot } from './layout-evidence.ts'

export interface LayoutRules {
  readonly [node: string]: Partial<Record<LayoutFacet, 'exact' | { readonly tolerance: number }>>
}

export interface LayoutDifference {
  readonly node: string
  readonly field: string
  readonly baseline: string | number
  readonly candidate: string | number
  readonly delta?: number
  readonly tolerance?: number
}

export interface LayoutComparison {
  readonly status: 'pass' | 'different' | 'incomplete'
  readonly gaps: readonly string[]
  readonly differences: readonly LayoutDifference[]
}

const frameFields = ['x', 'y', 'width', 'height'] as const

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function numeric(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isFrame(value: unknown): value is LayoutFrame {
  return isLayoutSize(value) && 'x' in value && numeric(value.x) && 'y' in value && numeric(value.y)
}

function isSnapshot(value: unknown): value is LayoutSnapshot {
  if (
    !record(value) ||
    value.schema !== 1 ||
    !record(value.source) ||
    !record(value.nodes) ||
    !Array.isArray(value.issues) ||
    !value.issues.every((issue: unknown) => record(issue) && typeof issue.message === 'string')
  ) {
    return false
  }
  const { scenario, checkpoint, fixture, source, profile, nodes } = value
  if (
    ![scenario, checkpoint, fixture, source.revision, source.build].every(
      (part) => typeof part === 'string' && part,
    )
  ) {
    return false
  }
  if (
    profile !== null &&
    (!record(profile) ||
      !isLayoutSize(profile.contentSize) ||
      !numeric(profile.scale) ||
      profile.scale <= 0 ||
      (profile.renderer !== 'browser-dom' && profile.renderer !== 'nativescript-core/appkit') ||
      (profile.runtime !== null && typeof profile.runtime !== 'string'))
  ) {
    return false
  }
  return Object.values(nodes).every((node) => {
    if (
      !record(node) ||
      typeof node.selector !== 'string' ||
      typeof node.kind !== 'string' ||
      !record(node.reading)
    ) {
      return false
    }
    const { frame, text, value, placeholder, fontSize } = node.reading
    return (
      (frame === undefined || isFrame(frame)) &&
      [text, value, placeholder].every(
        (entry) => entry === undefined || typeof entry === 'string',
      ) &&
      (fontSize === undefined || (numeric(fontSize) && fontSize >= 0))
    )
  })
}

function differencesFor(
  node: string,
  field: string,
  baseline: string | number,
  candidate: string | number,
  tolerance: number,
): LayoutDifference[] {
  if (typeof baseline === 'number' && typeof candidate === 'number') {
    const delta = candidate - baseline
    return Math.abs(delta) <= tolerance
      ? []
      : [{ node, field, baseline, candidate, delta, tolerance }]
  }
  return baseline === candidate ? [] : [{ node, field, baseline, candidate }]
}

/** Compare saved layout evidence using the application's declared requirements. */
export function compareLayout(
  baseline: unknown,
  candidate: unknown,
  rules: LayoutRules,
): LayoutComparison {
  if (!isSnapshot(baseline) || !isSnapshot(candidate)) {
    return {
      status: 'incomplete',
      gaps: ['Expected two layout snapshots with schema 1'],
      differences: [],
    }
  }

  const gaps: string[] = []
  const differences: LayoutDifference[] = []
  for (const [side, snapshot] of Object.entries({ baseline, candidate })) {
    if (!snapshot.profile) {
      gaps.push(`${side}: no measured content profile`)
    }
    gaps.push(...snapshot.issues.map((issue) => `${side}: ${issue.message}`))
  }

  for (const key of ['scenario', 'checkpoint', 'fixture'] as const) {
    if (baseline[key] !== candidate[key]) {
      gaps.push(`Incompatible ${key}: ${baseline[key]} and ${candidate[key]}`)
    }
  }
  const aSize = baseline.profile?.contentSize
  const bSize = candidate.profile?.contentSize
  if (aSize && bSize && (aSize.width !== bSize.width || aSize.height !== bSize.height)) {
    gaps.push('Incompatible measured content sizes')
  }

  if (gaps.length) {
    return { status: 'incomplete', gaps, differences }
  }

  let count = 0
  for (const [name, facets] of Object.entries(rules)) {
    const a = Object.hasOwn(baseline.nodes, name) ? baseline.nodes[name]?.reading : undefined
    const b = Object.hasOwn(candidate.nodes, name) ? candidate.nodes[name]?.reading : undefined
    for (const facet of Object.keys(facets)) {
      if (!layoutFacets.some((entry) => entry === facet)) {
        gaps.push(`Invalid layout facet: ${name}.${facet}`)
      }
    }
    for (const facet of layoutFacets) {
      const rule = facets[facet]
      if (rule === undefined) {
        continue
      }
      count++
      const tolerance = rule === 'exact' ? 0 : rule?.tolerance
      if (
        !numeric(tolerance) ||
        tolerance < 0 ||
        (facet !== 'frame' && facet !== 'fontSize' && rule !== 'exact')
      ) {
        gaps.push(`Invalid comparison rule: ${name}.${facet}`)
        continue
      }

      const before = a?.[facet]
      const after = b?.[facet]
      if (before === undefined || after === undefined) {
        const side =
          before === undefined ? (after === undefined ? 'both snapshots' : 'baseline') : 'candidate'
        gaps.push(`Missing ${name}.${facet} in ${side}`)
      } else if (isFrame(before) && isFrame(after)) {
        for (const field of frameFields) {
          differences.push(
            ...differencesFor(name, `frame.${field}`, before[field], after[field], tolerance),
          )
        }
      } else if (typeof before !== 'object' && typeof after !== 'object') {
        differences.push(...differencesFor(name, facet, before, after, tolerance))
      }
    }
  }
  if (!count) {
    gaps.push('Expected at least one comparison rule')
  }
  return {
    status: gaps.length ? 'incomplete' : differences.length ? 'different' : 'pass',
    gaps,
    differences,
  }
}
