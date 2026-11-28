import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readDecisions } from './check-decisions.ts'

const ledger = `# Decisions

| #   | Decision | Status | Rationale | Where |
| --- | --- | --- | --- | --- |
| 1   | One source tree | **Forced** | why | architecture |
| 2   | Suffix resolution (\`'a' \\| 'b'\`) | Decided | why | module-resolution |
`

test('reads numbered decisions and unescapes table cells', () => {
  const { decisions, errors } = readDecisions(ledger)

  assert.deepEqual(errors, [])
  assert.deepEqual(decisions.get(1), { statement: 'One source tree', status: 'forced' })
  assert.deepEqual(decisions.get(2), {
    statement: "Suffix resolution (`'a' | 'b'`)",
    status: 'decided',
  })
})

test('rejects duplicate numbers, invalid statuses, and incomplete rows', () => {
  const { errors } = readDecisions(ledger + [
    '| 2 | Conflicting decision | Decided | why | architecture |',
    '| 3 | Unclear decision | Pending | why | architecture |',
    '| 4 | Incomplete decision | Decided | | architecture |',
  ].join('\n'))

  assert.match(errors[0], /duplicate decision #2/)
  assert.match(errors[1], /invalid decision row #3/)
  assert.match(errors[2], /invalid decision row #4/)
})

test('rejects a missing ledger table', () => {
  assert.match(readDecisions('# Decisions').errors[0], /no decision rows/)
})
