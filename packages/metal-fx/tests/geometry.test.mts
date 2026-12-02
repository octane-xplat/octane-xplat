import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ringGeometry } from '../src/geometry.ts'

test('clamps radius and crop for different control shapes', () => {
  assert.deepEqual(ringGeometry(140, 40, 1, 1.6), {
    width: 140,
    height: 40,
    radius: 20,
    thickness: 1,
    cropX: 0.625,
    cropY: 0.625,
  })

  assert.equal(ringGeometry(400, 80, 1, 1.6, 100).cropX, 1)
  assert.equal(ringGeometry(32, 32, 2, 1.3, 100).radius, 16)
  assert.equal(ringGeometry(32, 32, 2, 1.3, -1).radius, 0)
  assert.equal(ringGeometry(32, 32, 2, 1.3, Number.NaN).radius, 16)
})
