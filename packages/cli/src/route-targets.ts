import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type RouteTarget } from './route-config.ts'
import { hasNative, hasWeb } from './targets.ts'

// Keep this in output order. Linux is the existing web-fallback graph.
export const routePreferences = {
  web: ['web'],
  ios: ['ios', 'mobile'],
  android: ['android', 'mobile'],
  mobile: ['mobile'],
  macos: ['macos'],
  windows: ['windows'],
  linux: ['linux', 'web'],
} as const

type RouteVariant = keyof typeof routePreferences

export const routeVariants = Object.keys(routePreferences) as RouteVariant[]

// The public CLI uses Go's static project inventory and passes its result to
// the worker. Repository scripts also run the planner without the Go binary.
export function resolveRouteVariants(cwd: string, configured?: RouteTarget[]): RouteVariant[] {
  const enabled = new Set<RouteTarget>(configured)

  if (!configured) {
    const manifestPath = join(cwd, 'package.json')
    let manifest
    try {
      manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
        throw error
      }
    }
    const declared = { ...manifest?.dependencies, ...manifest?.devDependencies }
    const options = manifest?.xplat?.targets
    if (hasWeb(cwd)) {
      enabled.add('web')
    }
    if (hasNative(cwd)) {
      for (const platform of ['ios', 'android', 'windows'] as const) {
        if (typeof declared[`@nativescript/${platform}`] === 'string') {
          enabled.add(platform)
        }
      }
    }
    if (options?.windows?.toolchain != null) {
      enabled.add('windows')
    }
    if (options?.macos?.runtime === 'appkit-node-api') {
      enabled.add('macos')
    }
    if (!enabled.size && options?.linux?.runtime === 'gtk') {
      throw new Error(
        'xplat routes does not generate a .gtk catalog; declare other route consumers in xplat.routes.json',
      )
    }
  }

  if (!enabled.size) {
    throw new Error('No supported route target found; declare targets in xplat.routes.json')
  }

  return routeVariants.filter((variant) =>
    variant === 'mobile' ? enabled.has('ios') || enabled.has('android') : enabled.has(variant),
  )
}

const ownershipPrefix = '// xplat routes ownership sha256: '
const digest = (source: string | Buffer) => createHash('sha256').update(source).digest('hex')

export function markRouteVariant(source: string): string {
  return `${ownershipPrefix}${digest(source)}\n${source}`
}

export function isOwnedRouteVariant(source: Buffer): boolean {
  const newline = source.indexOf(10)
  if (newline !== ownershipPrefix.length + 64) {
    return false
  }

  return (
    source.subarray(0, newline).toString() ===
    ownershipPrefix + digest(source.subarray(newline + 1))
  )
}
