import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import { computeCascade, registerStylesheet, stylesheetScope } from '@octane-xplat/css-engine'
import { colorChannels } from '../../src/components/layout/smooth-corners/validation.ts'
import { clipsChildren } from '../../src/components/layout/smooth-corners/surface.ts'
import { packMasonCorners, writeMasonPath } from '../../src/components/layout/smooth-corners/mason-commands.ts'

function load(platform, globals) {
  const source = readFileSync(new URL(`../../src/components/layout/smooth-corners/apply.${platform}.ts`, import.meta.url), 'utf8')
  const js = stripTypeScriptTypes(source)
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '')

  const context = {
    writeMasonPath,
    packMasonCorners,
    colorChannels,
    Color: class {
      constructor(value) {
        this.ios = { CGColor: value }
        this.android = value
      }
    },
    Utils: { layout: { toDevicePixels: (value) => value } },
    ...globals,
  }

  runInNewContext(js, context)
  return context
}

const iosGeometryCalls = []
const encodeSmoothCorners = (radius) => Array.from({ length: 4 }, () => [radius, 0, 0.65, 4, 1]).flat()
const ios = load('ios', {
  encodeSmoothCorners,
  mason_smooth_corners_path(width, height, corners, count, output, capacity) {
    iosGeometryCalls.push({ width, height, radius: corners[0], count, capacity })
    if (output) {output.set([0, 0, 0, 0, 0, 0, 0, 0, 1, width, height, 0, 0, 0, 0, 0])}
    return 16
  },
  CGPathCreateMutable: () => [],
  CGPathMoveToPoint(path, _transform, x, y) { path.push(['M', x, y]) },
  CGPathAddLineToPoint(path, _transform, x, y) { path.push(['L', x, y]) },
  CGPathAddCurveToPoint() {},
  CGPathAddArc() {},
  CGPathCloseSubpath() {},
})

function iosView() {
  return {
    style: {},
    ios: { layer: { mask: null, bounds: {}, addSublayer() {} } },
    getActualSize: () => ({ width: 200, height: 120 }),
  }
}

function extend(methods) {
  return class {
    constructor() {
      Object.assign(this, { setBounds() {} }, methods)
    }
  }
}

const androidGeometryCalls = []
const android = load('android', {
  Array: { create: (_type, length) => new Array(length) },
  encodeSmoothCorners,
  org: { nativescript: { mason: { masonkit: { Mason: {
    nativeSmoothCorners(width, height, corners) {
      androidGeometryCalls.push({ width, height, corners })
      return [
        0, corners[0], 0, 0, 0, 0, 0, 0,
        1, width, 0, 0, 0, 0, 0, 0,
        2, width, 2, width, 4, width, 6, 0,
        3, width - 8, 8, 8, 0, 90, width - 8, 16,
        4, 0, 0, 0, 0, 0, 0, 0,
      ]
    },
  } } } } },
  android: {
    graphics: {
      Matrix: class {
        setScale(x, y) { this.scale = [x, y] }
      },
      Path: class {
        commands = []
        moveTo(...args) { this.commands.push(['M', ...args]) }
        lineTo(...args) { this.commands.push(['L', ...args]) }
        cubicTo(...args) { this.commands.push(['C', ...args]) }
        arcTo(bounds, ...args) { this.commands.push(['A', ...bounds.args, ...args]) }
        close() { this.commands.push(['Z']) }
        transform(matrix) { this.scale = matrix.scale }
      },
      RectF: class {
        constructor(...args) { this.args = args }
      },
    },
    view: { ViewOutlineProvider: { extend } },
    os: { Build: { VERSION: { SDK_INT: 35 } } },
  },
})

function androidView() {
  return {
    style: { backgroundColor: 'red' },
    getActualSize: () => ({ width: 200, height: 120 }),
    android: {
      setOutlineProvider(value) {
        this.outline = value
        value?.getOutline(this, {
          setPath(path) {
            assert.ok(path, 'provider is valid on synchronous installation')
          },
          setConvexPath(path) {
            assert.ok(path)
          },
        })
      },
      setClipToOutline(value) {
        this.clip = value
      },
      setClipChildren(value) {
        this.clipChildren = value
      },
      setClipToPadding(value) {
        this.clipPadding = value
      },
      invalidateOutline() {},
      getElevation() {
        return this.elevation ?? 0
      },
      getOutlineProvider() {
        return this.outline ?? null
      },
      getClipToOutline() {
        return this.clip ?? false
      },
      getClipChildren() {
        return this.clipChildren ?? true
      },
      getClipToPadding() {
        return this.clipPadding ?? true
      },
      setElevation(value) {
        this.elevation = value
      },
    },
  }
}

test('overflow defaults to visible and only hidden on both axes requests a curved clip', () => {
  assert.equal(clipsChildren(undefined), false)
  assert.equal(clipsChildren('visible'), false)
  assert.equal(clipsChildren('hidden'), true)
  assert.equal(clipsChildren('hidden', 'visible'), false)
})

// ---- Class cascade → clipsChildren seam (issue #204) ----------------------
//
// Authored overflow must always win on a SmoothCorners content host. Browsers
// and the desktop engine rank unlayered rules above every @layer, and the
// native transform flattens layers so equal-specificity classes follow
// registration order. A package stylesheet pinning `overflow` therefore broke
// either authored shape; the visible default instead relies on the platform's
// initial value, so authored classes govern unconditionally.

// Whatever stylesheets the package ships right now — registered after the
// authored sheet so a competing default loses only when it actually
// outranks authored rules (the failure order the issue observed).
const packageSheets = readdirSync(new URL('../../src/components/layout/smooth-corners', import.meta.url))
  .filter((name) => name.endsWith('.css'))
  .sort()
  .map((name) => readFileSync(new URL(`../../src/components/layout/smooth-corners/${name}`, import.meta.url), 'utf8'))

let sheetSeq = 0

function registerAuthored(css) {
  const id = `smooth-cascade-${sheetSeq++}`

  registerStylesheet(id, css)
  for (const [index, sheet] of packageSheets.entries()) {
    registerStylesheet(`${id}-pkg-${index}`, sheet)
  }
}

function smoothHost(classes, style) {
  const n = {
    id: 'smooth-host',
    type: 'masonview',
    cssType: 'masonview',
    cssClasses: new Set(classes),
    cssPseudoClasses: new Set(),
    parent: null,
    children: [],
    props: { className: classes.join(' '), style },
  }

  n.getChildIndex = (child) => n.children.indexOf(child)
  n.getChildAt = (index) => n.children[index]
  n.getChildrenCount = () => n.children.length
  return n
}

// Mason expands `overflow` into per-axis longhands; engines that keep the
// shorthand feed both axes from the one key, matching style.overflow reads.
function resolvedClip(node) {
  const { style } = computeCascade(node, stylesheetScope())

  return clipsChildren(style.overflowX ?? style.overflow, style.overflowY ?? style.overflow)
}

test('authored classes govern content clipping through the class cascade', () => {
  // Bamboo utilities land inside a named layer — an unlayered package rule
  // outranks them in browsers and the desktop engine alike.
  registerAuthored('@layer utilities { .clip-utility { overflow: hidden } }')
  assert.equal(resolvedClip(smoothHost(['vx-smooth-corners', 'clip-utility'])), true)

  // Equal-specificity unlayered classes resolve by registration order after
  // the native transform flattens layers — package sheets registered last.
  registerAuthored('.clip-plain { overflow: hidden }')
  assert.equal(resolvedClip(smoothHost(['vx-smooth-corners', 'clip-plain'])), true)

  // Explicit authored visible still suppresses the clip.
  registerAuthored('.keep-open { overflow: visible }')
  assert.equal(resolvedClip(smoothHost(['vx-smooth-corners', 'keep-open'])), false)

  // No authored overflow: the platform initial is visible — no clip.
  assert.equal(resolvedClip(smoothHost(['vx-smooth-corners'])), false)

  // An inline style still outranks every class.
  assert.equal(resolvedClip(smoothHost(['vx-smooth-corners'], { overflow: 'hidden' })), true)
})

test('Android elevation consumes Mason commands, scales once and reuses unchanged geometry', () => {
  const view = androidView()
  const previous = android.Utils.layout.toDevicePixels
  const start = androidGeometryCalls.length
  android.Utils.layout.toDevicePixels = (value) => value * 3.25
  const props = { corners: 24, android: { elevation: 8 } }
  let path
  const readOutline = () => view.android.outline.getOutline(view.android, {
    setPath(value) { path = value },
  })

  try {
    android.applySmoothShadow(view, props)
    readOutline()
    assert.deepEqual(path.scale, [3.25, 3.25])
    assert.deepEqual(Array.from(path.commands, (command) => Array.from(command)), [
      ['M', 24, 0], ['L', 200, 0], ['C', 200, 2, 200, 4, 200, 6],
      ['A', 184, 0, 200, 16, 0, 90, false], ['Z'],
    ])
    assert.equal(view.android.elevation, 26)
    assert.equal(androidGeometryCalls[start].width, 200)
    assert.equal(androidGeometryCalls[start].height, 120)
    assert.equal(androidGeometryCalls[start].corners.length, 20)
    android.applySmoothShadow(view, { ...props, android: { elevation: 4 } })
    assert.equal(androidGeometryCalls.length, start + 1)
    assert.equal(view.android.elevation, 13)
    view.getActualSize = () => ({ width: 220, height: 120 })
    android.applySmoothShadow(view, props)
    readOutline()
    assert.equal(androidGeometryCalls.length, start + 2)
    assert.equal(path.commands[1][1], 220)
  } finally {
    android.Utils.layout.toDevicePixels = previous
    android.disposeSmoothShadow(view)
  }
})

test('Android: the outer shadow remains unclipped and clears when removed', () => {
  const view = androidView()

  view.style = {}
  android.applySmoothShadow(view, { corners: 24, android: { elevation: 8 } })
  assert.equal(view.android.elevation, 8)
  assert.equal(view.android.clipChildren, false)
  android.applySmoothShadow(view, { corners: 24 })
  assert.equal(view.android.elevation, 0)
})

const macos = load('macos', {
  NSThread: { mainThread: { threadDictionary: {
    objectForKey(key) {
      assert.equal(key, 'xplatMasonHost')
      return {
        performSelectorWithObjectWithObject(selector, op, args) {
          assert.equal(selector, 'invoke:args:')
          assert.equal(op, 'smoothCornerPath')
          assert.equal(args[2].length, 20)
          const commands = [
            0, 20, 0, 0, 0, 0, 0, 0,
            3, 20, 20, 20, 0, 90, 20, 40,
            4, 0, 0, 0, 0, 0, 0, 0,
          ]
          return { count: commands.length, objectAtIndex: (index) => commands[index] }
        },
      }
    },
  } } },
  CAShapeLayer: { new: () => ({ removeFromSuperlayer() {} }) },
  CGPathCreateMutable: () => [],
  CGPathMoveToPoint(path, _transform, x, y) { path.push(['M', x, y]) },
  CGPathAddLineToPoint() {},
  CGPathAddCurveToPoint() {},
  CGPathAddArc(path, _transform, ...args) { path.push(['A', ...args]) },
  CGPathCloseSubpath(path) { path.push(['Z']) },
  NSColor: { blackColor: { CGColor: 'black' } },
  NSMakeSize: (width, height) => ({ width, height }),
})

test('AppKit packs corner options and mirrors Mason path points and arcs into layer space', () => {
  assert.deepEqual(packMasonCorners({
    topLeft: { radius: 12, curve: 'squircle', smoothing: 0.6, preserveSmoothing: false },
    topRight: { radius: 18, curve: 'superellipse', exponent: 6 },
    bottomLeft: 8,
  }), [
    12, 1, 0.6, 4, 0,
    18, 2, 0.65, 6, 1,
    0, 0, 0.65, 4, 1,
    8, 0, 0.65, 4, 1,
  ])
  const path = macos.createMasonCornerPath(200, 120, 24)
  assert.deepEqual(path, [
    ['M', 20, 120],
    ['A', 20, 100, 20, -0, -Math.PI / 2, true],
    ['Z'],
  ])
})

test('macOS: default content is unmasked and hidden clipping can be removed', () => {
  macos.applySmoothClip({ layer: null }, 200, 120, { corners: 24 }, false)

  const view = { layer: { mask: null } }

  macos.applySmoothClip(view, 200, 120, { corners: 24 }, false)
  assert.equal(view.layer.mask, null)
  macos.applySmoothClip(view, 200, 120, { corners: 24 }, true)

  const mask = view.layer.mask

  assert.ok(mask.path)
  macos.applySmoothClip(view, 200, 120, { corners: 24 }, false)
  assert.equal(view.layer.mask, null)

  const foreign = {}

  view.layer.mask = foreign
  macos.applySmoothClip(view, 200, 120, { corners: 24 }, false)
  assert.equal(view.layer.mask, foreign)
})

test('iOS shadow uses Mason geometry with spread and keeps the Core Animation shadow options', () => {
  const view = iosView()
  const start = iosGeometryCalls.length
  ios.applySmoothShadow(view, {
    corners: 24,
    shadow: { color: '#123456', blur: 10, spread: 5, offsetX: 2, offsetY: 8, opacity: 0.5 },
  })

  assert.deepEqual(iosGeometryCalls.slice(start), [
    { width: 210, height: 130, radius: 24, count: 20, capacity: 0 },
    { width: 210, height: 130, radius: 24, count: 20, capacity: 16 },
  ])
  const layer = view.ios.layer
  assert.deepEqual(layer.shadowPath, [['M', 0, 0], ['L', 210, 130]])
  assert.equal(layer.shadowOffset.width, -3)
  assert.equal(layer.shadowOffset.height, 3)
  assert.equal(layer.shadowRadius, 10)
  assert.equal(layer.shadowOpacity, 0.5)
  ios.disposeSmoothShadow(view)
  assert.equal(layer.shadowPath, null)
})

test('negative spread can shrink a native shadow away without invalid geometry', () => {
  const view = iosView()
  const props = { corners: 24, shadow: { spread: -200 } }

  ios.applySmoothShadow(view, props)
  assert.equal(view.ios.layer.shadowPath, null)
  assert.equal(view.ios.layer.shadowOpacity, 0)

  const appkit = { layer: {} }

  macos.applySmoothShadow(appkit, 200, 120, props)
  assert.equal(appkit.layer.shadowPath, null)
  assert.equal(appkit.layer.shadowOpacity, 0)
})
