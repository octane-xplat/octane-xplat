import { copyFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import type { GtkRuntimeArchitecture } from '../linux/gtk-runtime.ts'
import { installedPackageRoot } from '../package-root.ts'

const packageName = '@octane-xplat/canvas'
const linuxTargets = { aarch64: 'arm64', x86_64: 'x64' } as const
export const gtkCanvasBuildMarker = '.xplat-gtk-canvas'

export function gtkCanvasPackages(root: string) {
  const canvas = installedPackageRoot(root, packageName)
  if (!canvas) {
    return
  }
  const plugin = installedPackageRoot(canvas, '@nativescript/canvas')
  const fonts = installedPackageRoot(canvas, '@nativescript/font-manager')
  if (!plugin || !fonts) {
    throw new Error(
      `Reinstall ${packageName} to restore its NativeScript Canvas and FontManager dependencies.`,
    )
  }
  return { canvas, plugin, fonts }
}

export type GtkCanvasPackages = NonNullable<ReturnType<typeof gtkCanvasPackages>>

export function gtkCanvasRuntime(packages: GtkCanvasPackages, nativeRuntime: boolean): Plugin {
  const entry = join(packages.canvas, 'src/index.gtk.ts')
  return {
    name: 'xplat:gtk-canvas',
    transform(_code, id) {
      if (id === entry && !nativeRuntime) {
        this.error(
          `${packageName} requires the NativeScript Linux runtime. Build the GTK app with xplat build linux.`,
        )
      }
    },
    resolveId: {
      order: 'pre',
      handler(id, importer) {
        // Match the JS bindings to the FontManager library/metadata shipped with Canvas.
        if (id === '@nativescript/font-manager' && importer?.startsWith(packages.plugin + '/')) {
          return join(packages.fonts, 'index.js')
        }
      },
    },
    generateBundle(_options, bundle) {
      const addOn = join(packages.plugin, 'index.js')
      if (Object.values(bundle).some((item) => item.type === 'chunk' && addOn in item.modules)) {
        this.emitFile({ type: 'asset', fileName: gtkCanvasBuildMarker, source: '1\n' })
      }
    },
  }
}

export function stageGtkCanvasRuntime(
  root: string,
  payload: string,
  architecture: GtkRuntimeArchitecture,
) {
  const packages = gtkCanvasPackages(root)
  if (!packages) {
    throw new Error(`GTK Canvas bundle requires ${packageName} in the app's dependencies.`)
  }
  const source = (path: string, target: string) => join(path, 'platforms/linux', target)
  const architectures =
    architecture === 'universal' ? (['aarch64', 'x86_64'] as const) : [architecture]
  for (const arch of architectures) {
    const destination = architecture === 'universal' ? join(payload, arch) : payload
    const library = linuxTargets[arch]
    const assets = [
      [source(packages.plugin, `lib/${library}/canvasnative.node`), 'lib/canvasnative.node'],
      [source(packages.fonts, `lib/${library}/libfontmanager.so`), 'lib/libfontmanager.so'],
      [source(packages.canvas, 'fontmanager.bin'), 'metadata/fontmanager.bin'],
    ]
    for (const [file, target] of assets) {
      const info = statSync(file, { throwIfNoEntry: false })
      if (!info?.isFile() || info.size === 0) {
        throw new Error(`GTK Canvas is missing its ${arch} asset: ${file}`)
      }
      copyFileSync(file, join(destination, target))
    }
  }
}
