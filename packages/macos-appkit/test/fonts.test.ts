import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { registerFontFamily, resolveFont } from '../src/fonts.ts'
import { mockGlobals } from './mock-globals.ts'

let restore: () => void
let hasWeightAxis = true
let createsDescriptor = true
const coordinates = new Map([
  [0, 400],
  [0.23, 510],
  [0.3, 590],
  [0.4, 700],
  [0.56, 860],
  [0.62, 1000],
])
const axis = new Map([
  ['identifier', 0x77676874],
  ['minimum', 1],
  ['maximum', 1000],
  ['default', 400],
])

before(() => {
  restore = mockGlobals({
    NSFont: {
      systemFontOfSizeWeight: (size, weight) => ({
        family: 'system',
        size,
        weight,
        fontDescriptor: { family: 'system' },
      }),
      fontWithDescriptorSize: (descriptor, size) => ({ ...descriptor, size }),
    },
    NSNumber: { numberWithUnsignedInt: (value) => value },
    kCTFontVariationAxisDefaultValueKey: { valueOf: () => 'default' },
    kCTFontVariationAxisIdentifierKey: { valueOf: () => 'identifier' },
    kCTFontVariationAxisMaximumValueKey: { valueOf: () => 'maximum' },
    kCTFontVariationAxisMinimumValueKey: { valueOf: () => 'minimum' },
    CTFontCopyVariation: (font) => ({
      objectForKey: () => (font.weight === 0 ? undefined : coordinates.get(font.weight)),
    }),
    CTFontCopyVariationAxes: () =>
      hasWeightAxis
        ? {
            count: 1,
            objectAtIndex: () => ({ objectForKey: (key) => axis.get(key.valueOf()) }),
          }
        : null,
    CTFontDescriptorCreateCopyWithVariation: (descriptor, _identifier, coordinate) =>
      createsDescriptor ? { ...descriptor, coordinate } : null,
    NSFontManager: {
      sharedFontManager: {
        fontWithFamilyTraitsWeightSize: (family, _traits, weight, size) =>
          family === 'Installed' ? { family, weight, size } : null,
      },
    },
  })
})

after(() => restore())

test('default system fonts respect size and CSS weights', () => {
  assert.equal(resolveFont(18).size, 18)
  assert.equal(resolveFont(24, 'bold').weight, 0.4)
  assert.equal(resolveFont(12, 50).weight, -0.8)
  assert.equal(resolveFont(12, '1000').weight, 0.62)
  assert.equal(resolveFont(12, 600).weight, 0.3)
  assert.equal(resolveFont(12, 'invalid').weight, 0)
})

test('intermediate system weights use the variable axis within adjacent native weights', () => {
  assert.equal(resolveFont(12, '450').coordinate, 450)
  assert.equal(resolveFont(12, 650.5, 'system-ui').coordinate, 650.5)
  assert.equal(resolveFont(12, 800.25, 'Missing').coordinate, 860)
  assert.equal(resolveFont(12, 599).weight, 0.3)
})

test('intermediate weights fall back to the native face when variation is unavailable', () => {
  hasWeightAxis = false
  try {
    assert.equal(resolveFont(12, 450).weight, 0.23)
  } finally {
    hasWeightAxis = true
  }

  createsDescriptor = false
  try {
    assert.equal(resolveFont(12, 450).weight, 0.23)
  } finally {
    createsDescriptor = true
  }
})

test('system families win even when a custom family is registered', () => {
  registerFontFamily('Test Sans', [{ weight: 400, descriptor: { family: 'custom' } }])
  for (const family of ['system-ui', '-apple-system', 'sans-serif']) {
    assert.equal(resolveFont(16, 700, `${family}, Test Sans`).family, 'system')
  }
})

test('registered faces are selected by weight without becoming the default', () => {
  registerFontFamily('Weighted', [
    { weight: 700, descriptor: { family: 'heavy' } },
    { weight: 400, descriptor: { family: 'regular' } },
  ])

  assert.deepEqual(resolveFont(22, 400, 'Weighted'), { family: 'regular', size: 22 })
  assert.equal(resolveFont(22, 450, 'Weighted').family, 'heavy')
  assert.equal(resolveFont(22, 700, 'Weighted').family, 'heavy')
  assert.equal(resolveFont(22, 900, 'Weighted').family, 'heavy')
  assert.equal(resolveFont(22).family, 'system')
})

test('registered faces can match weights outside the built-in AppKit steps', () => {
  registerFontFamily('Extended', [
    { weight: 50, descriptor: { family: 'extra thin' } },
    { weight: 100, descriptor: { family: 'thin' } },
    { weight: 450, descriptor: { family: 'book' } },
    { weight: 900, descriptor: { family: 'black' } },
    { weight: 950, descriptor: { family: 'extra black' } },
  ])

  assert.equal(resolveFont(22, '50', 'Extended').family, 'extra thin')
  assert.equal(resolveFont(22, '450', 'Extended').family, 'book')
  assert.equal(resolveFont(22, '950', 'Extended').family, 'extra black')
})

test('quoted family stacks fall through unavailable names to registered or installed fonts', () => {
  assert.equal(resolveFont(16, 400, 'Missing, "Test Sans", system-ui').family, 'custom')
  assert.equal(resolveFont(16, 400, 'Missing, Installed, system-ui').family, 'Installed')
  assert.equal(resolveFont(16, 700, 'Installed').weight, 9)
  assert.equal(resolveFont(16, 650, 'Installed').weight, 9)
  assert.equal(resolveFont(16, 400, 'Missing').family, 'system')
})

test('invalid registration cannot shadow a system family', () => {
  assert.throws(() => registerFontFamily('system-ui', [{ weight: 400, descriptor: {} }]))
  assert.throws(() => registerFontFamily('Empty', []))
  assert.throws(() => registerFontFamily('Broken', [{ weight: NaN, descriptor: {} }]))
  assert.throws(() => registerFontFamily('Broken', [{ weight: 400, descriptor: null }]))
})
