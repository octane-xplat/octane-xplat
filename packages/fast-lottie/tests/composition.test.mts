import assert from 'node:assert/strict'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import { maximumSourceBytes, readComposition } from '../src/composition.ts'

const source = new TextEncoder().encode(JSON.stringify({ w: 48, h: 32, ip: 2, op: 12, fr: 20 }))
const expected = { width: 48, height: 32, start: 2, frames: 10, rate: 20 }

test('reads playback metadata from JSON and TGS', async () => {
  assert.deepEqual(await readComposition(source), expected)
  assert.deepEqual(await readComposition(new Uint8Array(gzipSync(source))), expected)
})

test('rejects invalid timings and bounds the decompressed data', async () => {
  const invalid = new TextEncoder().encode('{"w":48,"h":32,"ip":2,"op":1,"fr":20}')
  await assert.rejects(readComposition(invalid), /invalid lottie/i)
  const oversized = new Uint8Array(gzipSync(new Uint8Array(maximumSourceBytes + 1)))
  await assert.rejects(readComposition(oversized), /decode budget/)
})
