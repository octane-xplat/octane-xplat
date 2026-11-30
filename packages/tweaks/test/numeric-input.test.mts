import assert from 'node:assert/strict'
import { test } from 'node:test'
import { steppedNumber, type EditorKeyEvent } from '../src/devtools/numeric-input.ts'

const arrowUp: EditorKeyEvent = {
  key: 'ArrowUp',
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  isComposing: false,
  defaultPrevented: false,
  preventDefault() {},
}

test('numeric editor shortcuts use the configured step and prefer Alt+Shift over either alone', () => {
  assert.equal(steppedNumber(arrowUp, 16, 4), 20)
  assert.equal(steppedNumber({ ...arrowUp, altKey: true }, 16, 4), 18)
  assert.equal(steppedNumber({ ...arrowUp, shiftKey: true }, 16, 4), 56)
  assert.equal(
    steppedNumber({ ...arrowUp, key: 'ArrowDown', altKey: true, shiftKey: true }, 16, 4),
    15.6,
  )
})

test('numeric editor stepping preserves decimals and leaves other keyboard commands alone', () => {
  assert.equal(steppedNumber({ ...arrowUp, altKey: true, shiftKey: true }, 0.2, 1), 0.3)
  assert.equal(steppedNumber(arrowUp, 1e-8, 2e-8), 3e-8)
  assert.equal(steppedNumber({ ...arrowUp, ctrlKey: true }, 16), undefined)
  assert.equal(steppedNumber({ ...arrowUp, isComposing: true }, 16), undefined)
})
