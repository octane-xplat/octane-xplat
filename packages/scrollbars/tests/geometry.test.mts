import assert from 'node:assert/strict'
import test from 'node:test'
import { thumbGeometry } from '../src/geometry.ts'

test('maps logical offsets to the complete thumb travel', () => {
  const sizes = { viewportExtent: 120, contentExtent: 640 }
  assert.deepEqual(thumbGeometry({ ...sizes, offset: -20 }, 120), {
    length: 24,
    travel: 96,
    maximum: 520,
    position: 0,
  })
  assert.equal(thumbGeometry({ ...sizes, offset: 260 }, 120).position, 48)
  assert.equal(thumbGeometry({ ...sizes, offset: 650 }, 120).position, 96)
})

test('zero-size content and short tracks keep finite, clamped geometry', () => {
  assert.deepEqual(thumbGeometry({ viewportExtent: 0, contentExtent: 0, offset: 0 }, 0), {
    length: 0,
    travel: 0,
    maximum: 0,
    position: 0,
  })
  assert.equal(thumbGeometry({ viewportExtent: 10, contentExtent: 100, offset: 90 }, 10).travel, 0)
})
