import assert from 'node:assert/strict'
import test from 'node:test'
import { compareLayout } from '../src/layout-comparison.ts'
import { bindLayoutSurface, inspectLayout, measureLayout } from '../src/layout-measure.ts'
import type { LayoutRequest, LayoutSnapshot } from '../src/layout-evidence.ts'

const request: LayoutRequest = {
  scenario: 'workspace',
  checkpoint: 'initial',
  fixture: 'empty-v1',
  source: { revision: 'original', build: 'web-build' },
  contentSize: { width: 640, height: 420 },
  targets: { composer: '#composer' },
  facets: ['frame', 'placeholder'],
}
const baseline: LayoutSnapshot = {
  schema: 1,
  scenario: request.scenario,
  checkpoint: request.checkpoint,
  fixture: request.fixture,
  source: request.source,
  profile: { renderer: 'browser-dom', runtime: 'test', contentSize: request.contentSize, scale: 2 },
  nodes: {
    composer: {
      selector: '#composer',
      kind: 'textarea',
      reading: { frame: { x: 10, y: 20, width: 300, height: 84 }, placeholder: 'Make a list' },
    },
  },
  issues: [],
}

test('compares requested fields across builds and preserves the field delta', () => {
  const candidate = structuredClone(baseline)
  const macos: LayoutSnapshot = {
    ...candidate,
    source: { revision: 'candidate', build: 'macos-build' },
    nodes: {
      composer: {
        selector: 'composer',
        kind: 'NSTextView',
        reading: { frame: { x: 10.5, y: 20, width: 300, height: 14 }, placeholder: 'Make a list' },
      },
    },
  }

  assert.deepEqual(
    compareLayout(baseline, macos, { composer: { frame: { tolerance: 1 }, placeholder: 'exact' } }),
    {
      status: 'different',
      gaps: [],
      differences: [
        {
          node: 'composer',
          field: 'frame.height',
          baseline: 84,
          candidate: 14,
          delta: -70,
          tolerance: 1,
        },
      ],
    },
  )
})

test('rejects missing fields, mismatched fixtures and unsupported schemas', () => {
  const rules = { composer: { frame: 'exact' } } as const
  assert.equal(compareLayout(baseline, { ...baseline, nodes: {} }, rules).status, 'incomplete')
  assert.equal(compareLayout(baseline, { ...baseline, schema: 2 }, rules).status, 'incomplete')
  assert.equal(
    compareLayout(baseline, { ...baseline, fixture: 'filled' }, rules).status,
    'incomplete',
  )
})

test('waits for stable measurements and reports the actual profile', async () => {
  let reads = 0
  const surface = bindLayoutSurface(() => {
    reads++
    return reads === 1
      ? { profile: null, nodes: {}, issues: [{ code: 'unavailable', message: 'Waiting' }] }
      : baseline
  })
  const result = await measureLayout(surface, request)
  assert.equal(reads, 3)
  assert.deepEqual(result, baseline)
})

test('settles diagnostic evidence and preserves the embedded snapshot shape', async () => {
  let reads = 0
  const surface = bindLayoutSurface((_, inspection) => {
    reads++
    const value = Math.min(2, reads)
    return {
      ...baseline,
      inspection: inspection
        ? {
            composer: {
              geometry: { layout: { status: 'unavailable', reason: 'fixture' } },
              resolved: { 'padding-left': { status: 'observed', source: 'fixture', value } },
            },
          }
        : undefined,
    }
  })
  const result = await inspectLayout(surface, {
    ...request,
    surfaceId: 'main',
    properties: ['padding-left'],
    snapshotFacets: request.facets,
  })

  assert.equal(reads, 3)
  assert.deepEqual(result.nodes.composer?.resolved['padding-left'], {
    status: 'observed',
    source: 'fixture',
    value: 2,
  })
  assert.deepEqual(result.layoutSnapshot, baseline)
  assert.equal(
    compareLayout(baseline, result.layoutSnapshot, { composer: { frame: 'exact' } }).status,
    'pass',
  )
})
