import { Utils } from '@nativescript/core'
import { encodeSmoothCorners } from '@octane-xplat/nativescript-mason-core/smooth-corners-config'
import { writeMasonPath } from './mason-commands'
import type { SmoothCornersProps } from './props'

declare const android: any
declare const Array: { create(type: 'double', length: number): number[] }
interface MasonGeometryBridge {
  nativeSmoothCorners(width: number, height: number, corners: number[]): ArrayLike<number> | null
}

declare const org: { nativescript: { mason: { masonkit: { Mason: MasonGeometryBridge } } } }

function createElevationPath(width: number, height: number, corners: number[], scale: number): any {
  const config = Array.create('double', corners.length)
  corners.forEach((value, index) => {
    config[index] = value
  })
  const commands = org.nativescript.mason.masonkit.Mason.nativeSmoothCorners(width, height, config)
  if (!commands) {
    throw new Error('Mason could not generate the smooth elevation outline')
  }

  const path = new android.graphics.Path()
  writeMasonPath(commands, {
    moveTo: (x, y) => path.moveTo(x, y),
    lineTo: (x, y) => path.lineTo(x, y),
    cubicTo: (x1, y1, x2, y2, x, y) => path.cubicTo(x1, y1, x2, y2, x, y),
    arcTo(cx, cy, radius, start, sweep) {
      const bounds = new android.graphics.RectF(cx - radius, cy - radius, cx + radius, cy + radius)
      path.arcTo(bounds, start, sweep, false)
    },
    close: () => path.close(),
  })

  // Android's outline consumes physical pixels. Scale the whole logical path once.
  const matrix = new android.graphics.Matrix()
  matrix.setScale(scale, scale)
  path.transform(matrix)
  return path
}

interface ElevationState {
  provider: any
  previousProvider: any
  previousElevation: number
  elevation: number
  clipChildren: boolean
  clipPadding: boolean
  clipOutline: boolean
  path: any
  geometry: string
}

const ownedElevations = new WeakMap<object, ElevationState>()

/** Restore the previous native owner only while our outline is still installed. */
export function disposeSmoothShadow(view: any): void {
  const state = ownedElevations.get(view)
  const native = view?.android

  if (state && native?.getOutlineProvider() === state.provider) {
    native.setOutlineProvider(state.previousProvider)
    if (native.getElevation() === state.elevation) {
      native.setElevation(state.previousElevation)
    }

    native.setClipToOutline(state.clipOutline)
    native.setClipChildren(state.clipChildren)
    native.setClipToPadding(state.clipPadding)
    native.invalidateOutline()
  }

  ownedElevations.delete(view)
}

/** Native elevation is explicitly Android-specific, outside the content clip. */
export function applySmoothShadow(view: any, props: SmoothCornersProps): void {
  const native = view?.android
  const size = view?.getActualSize?.()

  if (!native) {
    return
  }

  if (!props.android?.elevation) {
    disposeSmoothShadow(view)
    return
  }

  if (!size || size.width <= 0 || size.height <= 0) {
    return
  }

  const corners = encodeSmoothCorners(props.corners)
  const scale = Utils.layout.toDevicePixels(1)
  const geometry = [size.width, size.height, scale, ...corners].join(',')
  let state = ownedElevations.get(view)
  const path = state?.geometry === geometry
    ? state.path
    : createElevationPath(size.width, size.height, corners, scale)

  if (!state) {
    state = {
      provider: null,
      previousProvider: native.getOutlineProvider(),
      previousElevation: native.getElevation(),
      elevation: 0,
      clipChildren: native.getClipChildren(),
      clipPadding: native.getClipToPadding(),
      clipOutline: native.getClipToOutline(),
      path,
      geometry,
    }

    const current = state
    const Provider = android.view.ViewOutlineProvider.extend({
      getOutline(_target: any, outline: any) {
        if (android.os.Build.VERSION.SDK_INT >= 30) {
          outline.setPath(current.path)
        } else {
          outline.setConvexPath(current.path)
        }
      },
    })

    state.provider = new Provider()
    ownedElevations.set(view, state)
    native.setOutlineProvider(state.provider)
    native.setClipToOutline(false)
    native.setClipChildren(false)
    native.setClipToPadding(false)
  }

  if (state.geometry !== geometry) {
    state.geometry = geometry
    state.path = path
    native.invalidateOutline()
  }

  state.elevation = Utils.layout.toDevicePixels(props.android.elevation)
  native.setElevation(state.elevation)
}
