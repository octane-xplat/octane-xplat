import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { evidenceFor, writeEvidence } from './evidence.ts'

const source = { commit: 'test-commit', recipeBlob: 'test-blob' }
const result = {
  runId: '48c93036-b0ae-4d3c-a77e-4a5e6aa6b94b',
  target: 'web',
  status: 'pass',
  assertions: [{ name: 'signal updates in the target runtime', pass: true }],
}

test('records only the mapped assertion and preserves its tested revision', () => {
  const evidence = evidenceFor(source, result)
  assert.equal(evidence.outcome, 'passed')
  assert.equal(evidence.criterion, 'AC2')
  assert.deepEqual(evidence.source, source)
  assert.equal(evidenceFor(source, { ...result, assertions: [] }).outcome, 'unmapped')
  assert.equal(evidenceFor(source, { ...result, status: 'fail' }).outcome, 'failed')
  assert.equal(evidenceFor(source, { ...result, status: 'unavailable' }).outcome, 'unavailable')
})

test('replaying an observation reuses its file without overwriting different evidence', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'probe-evidence-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const evidence = evidenceFor(source, result)
  const first = writeEvidence(dir, evidence)

  assert.deepEqual(writeEvidence(dir, evidence), first)
  assert.throws(() => writeEvidence(dir, evidenceFor({ ...source, commit: 'new' }, result)), {
    code: 'EEXIST',
  })
  assert.equal(readFileSync(first.path, 'utf8'), first.data)
})
