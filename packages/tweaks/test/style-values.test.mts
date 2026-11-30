import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  joinBox,
  parseColor,
  parseGradient,
  parseShadows,
  serializeEditedColor,
  serializeGradient,
  serializeShadows,
  stepStyleValue,
  styleShorthand,
} from '../src/devtools/style-values.ts'

test('step units and property-specific bounds without rewriting complex values', () => {
  const event = {
    key: 'ArrowUp',
    altKey: true,
    shiftKey: true,
    ctrlKey: false,
    metaKey: false,
    isComposing: false,
    defaultPrevented: false,
    preventDefault() {},
  }
  assert.equal(stepStyleValue('width', '2rem', event), '2.1rem')
  assert.equal(stepStyleValue('opacity', '.95', event), '0.9501')
  assert.equal(stepStyleValue('gradientAngle', '359deg', event), '0deg')
  assert.equal(stepStyleValue('width', 'calc(100% - 4px)', event), undefined)
  assert.equal(stepStyleValue('padding', '0px', { ...event, key: 'ArrowDown' }), '0px')
  assert.equal(stepStyleValue('margin', '0px', { ...event, key: 'ArrowDown' }), '-0.1px')
})

test('shorthands, shadows and gradients retain nested color function syntax', () => {
  const border = styleShorthand('border', '1px solid rgb(15 23 42 / 50%)')
  assert.deepEqual(
    border?.parts.map(({ value }) => value),
    ['1px', 'solid', 'rgb(15 23 42 / 50%)'],
  )
  const margin = styleShorthand('margin', '4px 8px')
  assert.equal(joinBox(margin?.parts.map(({ value }) => value) ?? []), '4px 8px')

  const shadow =
    'inset 0px 1px 2px 0px rgba(0, 0, 0, 0.25), 0px 2px 8px 0px token(colors.blue.500/50)'
  const layers = parseShadows(shadow)
  assert(layers)
  assert.equal(serializeShadows(layers), shadow)
  assert.equal(parseShadows('var(--shadow)'), undefined)

  const gradient = 'linear-gradient(90deg, rgb(1, 2, 3) 0%, token(colors.blue.500/50) 100%)'
  const parts = parseGradient(gradient)
  assert(parts)
  assert.equal(serializeGradient(parts), gradient)
  assert.equal(parseGradient('radial-gradient(red, blue)'), undefined)
})

test('editing RGB opacity keeps RGB syntax', () => {
  assert.deepEqual(parseColor('rgb(15 23 42 / 50%)'), { hex: '#0f172a', alpha: 0.5 })
  assert.equal(serializeEditedColor('rgb(15 23 42)', '#0f172a', 0.5), 'rgb(15 23 42 / 0.5)')
})
