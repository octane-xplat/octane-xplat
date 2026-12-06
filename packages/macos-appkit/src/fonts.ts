import {
  CTFontCopyVariation,
  CTFontCopyVariationAxes,
  CTFontDescriptorCreateCopyWithVariation,
  kCTFontVariationAxisDefaultValueKey,
  kCTFontVariationAxisIdentifierKey,
  kCTFontVariationAxisMaximumValueKey,
  kCTFontVariationAxisMinimumValueKey,
  NSFont,
  NSFontDescriptor,
  NSFontManager,
  NSNumber,
  type NSArray,
  type NSDictionary,
} from '@octane-xplat/platform/macos'

interface FontFace {
  weight: number
  descriptor: NSFontDescriptor
}

const families = new Map<string, FontFace[]>()
const weights = [
  [100, -0.8, 1],
  [200, -0.6, 2],
  [300, -0.4, 3],
  [400, 0, 5],
  [500, 0.23, 6],
  [600, 0.3, 8],
  [700, 0.4, 9],
  [800, 0.56, 10],
  [900, 0.62, 12],
]

const aliases = new Map([
  ['thin', 100],
  ['extralight', 200],
  ['light', 300],
  ['normal', 400],
  ['regular', 400],
  ['medium', 500],
  ['semibold', 600],
  ['bold', 700],
  ['extrabold', 800],
  ['black', 900],
])

const systemFamilies = new Set(['system-ui', '-apple-system', 'sans-serif'])
const weightAxisTag = 0x77676874 // OpenType 'wght'

function systemFontWeightAxis(font: NSFont) {
  // Core Text's CFArray and CFDictionary results bridge to Foundation objects.
  const axes: NSArray<NSDictionary<unknown, unknown>> | null = CTFontCopyVariationAxes(font)

  for (let index = 0; axes && index < axes.count; index++) {
    const axis = axes.objectAtIndex(index)

    if (Number(axis.objectForKey(kCTFontVariationAxisIdentifierKey)) === weightAxisTag) {
      return axis
    }
  }
}

function systemFontWeight(font: NSFont, identifier: NSNumber) {
  const variation: NSDictionary<NSNumber, unknown> | null = CTFontCopyVariation(font)
  const coordinate = variation?.objectForKey(identifier)
  return Number(
    coordinate ?? systemFontWeightAxis(font)?.objectForKey(kCTFontVariationAxisDefaultValueKey) ?? NaN,
  )
}

function varySystemFont(font: NSFont, lowerFont: NSFont, requestedWeight: number, size: number) {
  const axis = systemFontWeightAxis(font)

  if (!axis) {
    return font
  }

  const identifier = NSNumber.numberWithUnsignedInt(weightAxisTag)
  const upperWeight = systemFontWeight(font, identifier)
  const minimum = Math.max(
    Number(axis.objectForKey(kCTFontVariationAxisMinimumValueKey) ?? NaN),
    systemFontWeight(lowerFont, identifier),
  )
  const maximum = Math.min(
    Number(axis.objectForKey(kCTFontVariationAxisMaximumValueKey) ?? NaN),
    upperWeight,
  )

  if (!(minimum <= maximum)) {
    return font
  }

  // Keep the native hundred-point faces as anchors. Some use a different axis
  // coordinate from CSS (for example, AppKit's 800 can use wght=860).
  const coordinate = Math.max(minimum, Math.min(requestedWeight, maximum))

  if (coordinate === upperWeight) {
    return font
  }

  const descriptor: NSFontDescriptor | null = CTFontDescriptorCreateCopyWithVariation(
    font.fontDescriptor,
    identifier,
    coordinate,
  )
  return (descriptor && NSFont.fontWithDescriptorSize(descriptor, size)) || font
}

/** Associate an app-owned family with native descriptors, without loading assets. */
export function registerFontFamily(family: string, faces: readonly FontFace[]) {
  if (!family?.trim() || !faces?.length) {
    throw new Error('A font family needs a name and at least one face')
  }

  const sorted = faces
    .map(({ weight, descriptor }) => {
      if (!Number.isFinite(weight) || !descriptor) {
        throw new Error('A font face needs a finite weight and a native descriptor')
      }

      return { weight, descriptor }
    })
    .sort((left, right) => left.weight - right.weight)

  const name = family.trim().toLowerCase()

  if (systemFamilies.has(name)) {
    throw new Error('System font family names cannot be registered')
  }

  families.set(name, sorted)
}

/** Resolve an explicit family stack, falling back to the weighted system font. */
export function resolveFont(size: number, weight: number | string = 400, family?: string): NSFont {
  const parsed = aliases.get(String(weight).toLowerCase()) ?? Number(weight)
  const numeric = Number.isFinite(parsed) ? parsed : 400
  const tableWeight = Math.min(900, numeric)
  const upperIndex = weights.findIndex(([limit]) => tableWeight <= limit)
  const [upperWeight, nativeWeight, managerWeight] = weights[upperIndex]
  const systemFont = () => {
    const pointSize = Number(size)
    const font = NSFont.systemFontOfSizeWeight(pointSize, nativeWeight)

    if (!font) {
      throw new Error('Failed to create the AppKit system font face')
    }

    if (upperIndex === 0 || tableWeight === upperWeight) {
      return font
    }

    const lowerFont = NSFont.systemFontOfSizeWeight(pointSize, weights[upperIndex - 1][1])
    return lowerFont ? varySystemFont(font, lowerFont, numeric, pointSize) : font
  }

  for (const name of String(family ?? '').split(',')) {
    const trimmed = name.trim().replace(/^['"]|['"]$/g, '')

    if (!trimmed) {
      continue
    }

    if (systemFamilies.has(trimmed.toLowerCase())) {
      return systemFont()
    }

    const faces = families.get(trimmed.toLowerCase())

    if (faces) {
      const face = faces.find((face) => numeric <= face.weight) ?? faces.at(-1)!
      const font = NSFont.fontWithDescriptorSize(face.descriptor, Number(size))

      if (font) {
        return font
      }
    } else {
      const manager = NSFontManager.sharedFontManager
      const font = manager.fontWithFamilyTraitsWeightSize(trimmed, 0, managerWeight, Number(size))

      if (font) {
        return font
      }
    }
  }

  return systemFont()
}
