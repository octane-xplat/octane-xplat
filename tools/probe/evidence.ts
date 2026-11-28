import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const casePath = 'examples/probes/signals.ts'
const recipePath = '.agents/docs/recipes/probe-platform-case.md'
const assertion = 'signal updates in the target runtime'

interface ProbeResult {
  runId: string
  status: string
  target: string
  assertions: { name: string; pass: boolean }[]
}

interface EvidenceSource {
  commit: string
  recipeBlob: string
}

export function evidenceSource(repo: string, file: string): EvidenceSource {
  if (relative(repo, file) !== casePath) {
    throw new Error(`--record-evidence is available for ${casePath}`)
  }

  const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim()
  if (git('status', '--porcelain', '--untracked-files=normal', '--ignore-submodules=none')) {
    throw new Error('--record-evidence requires a clean checkout')
  }

  const commit = git('rev-parse', 'HEAD')
  return { commit, recipeBlob: git('rev-parse', `${commit}:${recipePath}`) }
}

export function evidenceFor(source: EvidenceSource, result: ProbeResult) {
  if (!/^[0-9a-f-]{36}$/.test(result.runId)) {
    throw new Error('Probe evidence requires a valid run ID')
  }

  const matched = result.assertions.filter((entry) => entry.name === assertion)
  let outcome = 'unavailable'

  if (result.status === 'pass') {
    outcome = matched.length === 1 && matched[0].pass === true ? 'passed' : 'unmapped'
  } else if (result.status === 'fail') {
    outcome = 'failed'
  }

  return {
    schema: 1,
    source,
    recipe: 'probe-platform-case',
    criterion: 'AC2',
    scope: 'Maintained signals script and assertion',
    method: 'runtime-script',
    assertion,
    outcome,
    result,
  }
}

export function writeEvidence(dir: string, evidence: ReturnType<typeof evidenceFor>) {
  mkdirSync(dir, { recursive: true })
  const pending = mkdtempSync(join(dir, '.writing-'))
  const path = join(dir, `${evidence.result.runId}.json`)
  const data = JSON.stringify(evidence, null, 2) + '\n'

  try {
    const file = join(pending, 'evidence.json')
    writeFileSync(file, data)
    try {
      linkSync(file, path)
    } catch (error) {
      if (error.code !== 'EEXIST' || readFileSync(path, 'utf8') !== data) {
        throw error
      }
    }
  } finally {
    rmSync(pending, { recursive: true, force: true })
  }

  return { path, data }
}

export function recordProbeEvidence(
  repo: string,
  source: EvidenceSource,
  result: ProbeResult,
) {
  const evidence = evidenceFor(source, result)
  const { path, data } = writeEvidence(join(repo, 'research/probe-evidence'), evidence)
  const row = {
    artifact_key: `probe-evidence/${result.runId}.json`,
    sha256: createHash('sha256').update(data).digest('hex'),
    local_path: path,
    source_commit: source.commit,
    size_bytes: Buffer.byteLength(data),
    description: `Signals script result for probe-platform-case AC2 on ${result.target}`,
  }

  const added = spawnSync('silo', ['row', 'add', 'local_artifacts'], {
    cwd: repo,
    encoding: 'utf8',
    input: JSON.stringify(row),
  })

  if (added.status !== 0) {
    const key = JSON.stringify([row.artifact_key, row.sha256])
    const existing = spawnSync('silo', ['row', 'get', 'local_artifacts', key], {
      cwd: repo,
      encoding: 'utf8',
    })
    if (existing.status !== 0) {
      throw new Error(`Probe evidence saved at ${path}. Silo indexing failed: ${added.error?.message ?? added.stderr.trim()}`)
    }
  }

  return { path, outcome: evidence.outcome }
}
