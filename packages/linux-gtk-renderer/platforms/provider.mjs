import { existsSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const runtime = fileURLToPath(new URL('./', import.meta.url))
const coreSpecifier = '@nativescript/core'
const linuxCoreSpecifier = '@nativescript/core-linux'

/** @satisfies {import('@nativescript/vite/platforms').NativeScriptPlatform} */
const platform = {
  name: 'gtk',
  suffixes: ['.gtk'],
  provider: { root: join(runtime, 'core') },
  capabilities: {},
}

/**
 * Create a Core provider from this package's patched NativeScript toolchain.
 * @param {string} project The consuming app's absolute path.
 * @param {{ dependencyRoots: string[], reusedFiles: Set<string> } | undefined} linux
 */
export async function createNativeScriptProvider(project, linux) {
  let directory = project
  while (!existsSync(join(directory, 'package.json')) && dirname(directory) !== directory) {
    directory = dirname(directory)
  }
  const manifest = join(directory, 'package.json')
  const require = createRequire(import.meta.url)
  const corePackage = linux ? linuxCoreSpecifier : coreSpecifier
  const coreRoot = dirname(realpathSync(require.resolve(`${corePackage}/package.json`)))
  const { getPlatformBundleDefines, platformProviderPlugin } = await import(
    pathToFileURL(require.resolve('@nativescript/vite/platforms')).href
  )

  // The upstream plugin leaves shared modules to normal resolution. Pin
  // their package root too so provider and application imports share classes.
  /** @type {import('vite').Plugin} */
  const sharedCore = {
    name: 'xplat:gtk-shared-core',
    enforce: 'pre',
    resolveId(source) {
      if (source !== coreSpecifier && !source.startsWith(`${coreSpecifier}/`)) {
        return
      }

      const id = source === coreSpecifier ? 'index' : source.slice(coreSpecifier.length + 1)
      const modulePath = join(coreRoot, id)
      for (const ext of ['.js', '.mjs']) {
        for (const candidate of [`${modulePath}${ext}`, join(modulePath, `index${ext}`)]) {
          if (existsSync(candidate)) {
            return candidate
          }
        }
      }
    },
  }

  // NativeScript plugins use .linux.js for GTK. Xplat's own .linux leaves
  // target the WebView, so enable this suffix only inside these packages.
  const dependencyRoots = linux ? [coreRoot, ...linux.dependencyRoots] : []
  /** @type {import('vite').Plugin} */
  const linuxCore = {
    name: 'xplat:gtk-linux-core',
    enforce: 'pre',
    resolveId: {
      order: 'pre',
      handler(source, importer) {
        if (!linux) {
          return
        }
        let modulePath
        if (source === coreSpecifier || source.startsWith(`${coreSpecifier}/`)) {
          modulePath =
            source === coreSpecifier
              ? join(coreRoot, 'index')
              : join(coreRoot, source.slice(coreSpecifier.length + 1))
        } else if (
          importer &&
          /^\.{1,2}(\/|$)/.test(source) &&
          dependencyRoots.some((root) => importer.startsWith(root + '/'))
        ) {
          modulePath = join(dirname(importer), source)
        } else {
          return
        }
        const stem = modulePath.replace(/\.m?js$/, '')
        const candidates = [
          stem + '.linux.js',
          stem + '.js',
          stem + '.mjs',
          join(stem, 'index.linux.js'),
          join(stem, 'index.js'),
          join(stem, 'index.mjs'),
        ]
        const match = candidates.find(
          (file) => dependencyRoots.some((root) => file.startsWith(root + '/')) && existsSync(file),
        )
        if (match?.endsWith('.linux.js')) {
          linux.reusedFiles.add(match)
        }
        return match
      },
    },
  }

  /** @satisfies {import('vite').UserConfig} */
  const config = {
    build: {
      rollupOptions: {
        output: {
          // Core 9.1.3 expects NativeScript's WeakRef.get() during view setup.
          // GJS provides the standard WeakRef with equivalent deref() behavior.
          banner: [
            'globalThis.global ??= globalThis;',
            'if (globalThis.Zone === 1) delete globalThis.Zone;',
            'if (!WeakRef.prototype.get) Object.defineProperty(WeakRef.prototype, "get", { value: WeakRef.prototype.deref, configurable: true });',
          ].join('\n'),
        },
      },
    },
    define: {
      ...getPlatformBundleDefines(platform),
      ...(linux && { __LINUX__: 'true', __WINDOWS__: 'false' }),
      __COMMONJS__: 'false',
      __NS_WEBPACK__: 'false',
      __non_webpack_require__: 'globalThis.require',
      __NS_ENV_VERBOSE__: 'false',
      __NS_TARGET_FLAVOR__: '"none"',
      __NS_CLIENT_STRATEGY_URL__: '""',
      __NS_HMR_PROGRESS_OVERLAY_ENABLED__: 'false',
      __CSS_PARSER__: '"css-tree"',
      __UI_USE_XML_PARSER__: 'true',
      __UI_USE_EXTERNAL_RENDERER__: 'false',
      __TEST__: 'false',
      __CI__: 'false',
      __NS_APP_ROOT_DIR__: '"/app"',
      __NS_APP_ROOT_VIRTUAL__: '"/src"',
      'global.isVisionOS': 'false',
    },
    plugins: linux ? [linuxCore] : [platformProviderPlugin({ platform, coreRoot }), sharedCore],
    resolve: {
      alias: [
        { find: '~/package.json', replacement: manifest },
        {
          find: /^@octane-xplat\/nativescript-masonkit$/,
          replacement: join(runtime, 'mason.gtk.mjs'),
        },
        {
          find: /^@octane-xplat\/nativescript-masonkit\/style$/,
          replacement: join(runtime, 'mason.gtk.mjs'),
        },
      ],
    },
  }

  return { config }
}
