import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { MODE_FRAMES } from '../src/engine/registry'
import { frameMarks } from '../src/frame'
import { resolvePreset } from '../src/presets'
import type { OrbSize, OrbState } from '../src/props'

interface Golden {
  tolerance: number
  resolved: Record<string, unknown>
  cases: {
    key: string
    state: OrbState
    size: OrbSize
    t: number
    dots: number[]
    lines: number[]
  }[]
}

const golden: Golden = JSON.parse(
  readFileSync(new URL('./fixtures/orbs-golden.jsonl', import.meta.url), 'utf8'),
)

function maxError(values: number[], reference: number[]): number {
  expect(values).toHaveLength(reference.length)
  return Math.max(0, ...values.map((value, index) => Math.abs(value - reference[index])))
}

test('preserves upstream geometry and preset values at all 72 reference instants', () => {
  expect(golden.cases).toHaveLength(72)
  for (const sample of golden.cases) {
    const preset = resolvePreset(sample.state, sample.size)

    expect(preset).toEqual(golden.resolved[`${sample.state}-${sample.size}`])

    const { mode, opts } = preset
    const frame = MODE_FRAMES[mode](sample.size, sample.t, opts)
    const dots = frame.dots.flatMap(({ x, y, z, r, white, a }) => [x, y, z, r, white, a ?? 1])
    const lines = frame.lines.flatMap(({ x1, y1, x2, y2, white, a, w }) => [
      x1,
      y1,
      x2,
      y2,
      white,
      a ?? 1,
      w,
    ])

    expect(maxError(dots, sample.dots), sample.key).toBeLessThanOrEqual(golden.tolerance)
    expect(maxError(lines, sample.lines), sample.key).toBeLessThanOrEqual(golden.tolerance)
  }
})

test('orders edges behind dots and inverts only the ink for dark mode', () => {
  const { mode, opts } = resolvePreset('connecting', 64)
  const frame = MODE_FRAMES[mode](64, 0.6, opts)
  const light = frameMarks(frame, false)
  const dark = frameMarks(frame, true)

  expect(frame.lines.length).toBeGreaterThan(0)
  expect(light.slice(0, frame.lines.length).every((mark) => mark.kind === 'line')).toBe(true)
  expect(light.slice(frame.lines.length).every((mark) => mark.kind === 'circle')).toBe(true)
  for (const [index, mark] of light.entries()) {
    expect(mark.color[3]).toBe(dark[index].color[3])
    expect(mark.color[0] + dark[index].color[0]).toBeCloseTo(1, 2)
  }
})
