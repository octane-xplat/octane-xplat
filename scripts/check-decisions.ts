import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const ledger = '.agents/design/decisions.md'
const statuses = new Set([
  'forced',
  'decided',
  'provisional',
  'rejected',
  // Historical labels for decisions #15 and #27.
  'forced-ish',
  'forced (upstream) + decided (hook)',
])

export function readDecisions(source: string) {
  const decisions = new Map<number, { statement: string; status: string }>()
  const errors: string[] = []

  for (const [index, line] of source.split('\n').entries()) {
    if (!/^\|\s*\d+\s*\|/.test(line)) {
      continue
    }

    const [key, statement, label, rationale, where, ...extra] = line
      .trim()
      .replace(/^\||\|$/g, '')
      .split(/(?<!\\)\|/)
      .map((cell) => cell.replace(/\\\|/g, '|').trim())
    const num = Number(key)
    const status = label?.replace(/\*/g, '').toLowerCase() ?? ''

    if (
      !Number.isSafeInteger(num) ||
      num < 1 ||
      extra.length ||
      !statement ||
      !rationale ||
      !where ||
      !statuses.has(status)
    ) {
      errors.push(`${ledger}:${index + 1}: invalid decision row #${key}`)
    } else if (decisions.has(num)) {
      errors.push(`${ledger}:${index + 1}: duplicate decision #${num}`)
    } else {
      decisions.set(num, { statement, status })
    }
  }

  if (!decisions.size && !errors.length) {
    errors.push(`${ledger}: no decision rows parsed`)
  }

  return { decisions, errors }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { ref: { type: 'string' }, list: { type: 'boolean' } } })
  const root = fileURLToPath(new URL('../', import.meta.url))
  const commit = values.ref && execFileSync(
    'git',
    ['rev-parse', '--verify', '--end-of-options', `${values.ref}^{commit}`],
    { cwd: root, encoding: 'utf8' },
  ).trim()
  const source = commit
    ? execFileSync('git', ['show', `${commit}:${ledger}`], { cwd: root, encoding: 'utf8' })
    : readFileSync(resolve(root, ledger), 'utf8')
  const { decisions, errors } = readDecisions(source)

  if (errors.length) {
    console.error(errors.join('\n'))
    process.exitCode = 1
  } else if (values.list) {
    for (const [num, { status, statement }] of decisions) {
      console.log(`#${num}\t${status}\t${statement}`)
    }
  } else {
    console.log(`Decision ledger: ${decisions.size} valid entries.`)
  }
}
