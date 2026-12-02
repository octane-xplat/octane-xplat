// @ts-nocheck — .mjs→.ts port: annotations pending (transitional)
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { scratchResolver } from './project.ts'

export default async function nativeCaseConfig(project, target) {
  const load = async (name) =>
    import(pathToFileURL(createRequire(join(project, 'package.json')).resolve(name)).href)

  const [{ octane }, { nativeScriptRenderer }, { css, boundary, native, nodeEnvDefine }] =
    await Promise.all([
      load('octane/compiler/vite'),
      load('@octane-xplat/nativescript-octane/config'),
      load('@octane-xplat/cli/vite'),
    ])

  const previousDirectory = process.cwd()
  const previousTarget = process.env.XPLAT_TARGET
  let nativeCss
  let nativeRegex

  try {
    process.chdir(project)
    process.env.XPLAT_TARGET = target

    const preset = await native('production')

    const plugins = preset.plugins.flat(Infinity)

    nativeCss = plugins.find((plugin) => plugin?.name === 'xplat-native-css')
    if (!nativeCss) {
      throw new Error('NativeScript preset is missing its CSS normalization plugin')
    }

    nativeRegex = plugins.find((plugin) => plugin?.name === 'xplat-native-unicode-regex')
    if (!nativeRegex) {
      throw new Error('NativeScript preset is missing its Unicode regex transform')
    }
  } finally {
    process.chdir(previousDirectory)
    if (previousTarget === undefined) {
      delete process.env.XPLAT_TARGET
    } else {
      process.env.XPLAT_TARGET = previousTarget
    }
  }

  return {
    root: project,
    // The npm `process.env.NODE_ENV` convention — package dev/prod switches
    // (lexical among them) read it bare; the NS runtime has no `process`,
    // so unrewritten reads throw at module eval.
    define: {
      ...nodeEnvDefine('production'),
      // The isolated case is a standalone Vite library, not the NativeScript
      // host bundle, so it needs the same target globals for native plugins.
      __ANDROID__: JSON.stringify(target === 'android'),
      __IOS__: JSON.stringify(target === 'ios'),
      __VISIONOS__: 'false',
      // Plugins with a windows target (masonkit) guard on this global.
      __WINDOWS__: 'false',
      __APPLE__: JSON.stringify(target === 'ios'),
      // The host preset already maps this legacy loader to NativeScript's
      // require. Canvas uses it to load its Android system library.
      __non_webpack_require__: 'globalThis.require',
      'global.isAndroid': JSON.stringify(target === 'android'),
      'global.isIOS': JSON.stringify(target === 'ios'),
    },
    plugins: [
      scratchResolver(project),
      css(target),
      nativeCss,
      boundary(target),
      nativeRegex,
      octane({
        renderers: {
          registry: { nativescript: nativeScriptRenderer },
          rules: [{ include: '**/*.{tsx,tsrx}', renderer: 'nativescript' }],
        },
      }),
    ],
    resolve: {
      conditions: ['native'],
      alias: [{ find: /^octane$/, replacement: 'octane/universal/native' }],
      extensions: [
        `.${target}.tsrx`,
        '.mobile.tsrx',
        '.tsrx',
        `.${target}.tsx`,
        '.mobile.tsx',
        '.tsx',
        `.${target}.ts`,
        '.mobile.ts',
        // Platform .js before the shared default: NativeScript plugins
        // ship `main: "index"` with only `index.ios.js`/`index.android.js`
        // on disk — without this tier a leaf's plugin dep cannot resolve
        // in the case bundle even though the host bundle resolves it.
        `.${target}.js`,
        '.mobile.js',
        '.ts',
        '.ts',
        '.js',
        '.json',
      ],
    },
    build: {
      outDir: 'case-dist',
      emptyOutDir: false,
      minify: false,
      lib: { entry: 'src/case.ts', formats: ['cjs'], fileName: () => 'case.cjs' },
      rolldownOptions: {
        moduleTypes: { '.tsrx': 'tsx' },
        external: (id) =>
          // The Android APK needs Canvas's Java/Kotlin bindings at build time.
          (target === 'android' && id === '@nativescript/canvas') ||
          id === '@nativescript/core' ||
          id.startsWith('@nativescript/core/') ||
          id === '@octane-xplat/nativescript-mason-core' ||
          id === '@octane-xplat/nativescript-octane' ||
          id === '@nativescript-community/gesturehandler' ||
          id.startsWith('octane/'),
        // The runner serves a single case.cjs — dynamic import() must not
        // split sibling chunks (they'd never reach the app). Disabling
        // code splitting still keeps dynamic imports lazy, so per-module
        // import probes keep independent pass/fail reporting.
        output: {
          codeSplitting: false,
          // The host bundles Core once and exposes its package entry to
          // isolated cases. Core re-exports these same property objects;
          // reuse that entry instead of requiring an unregistered submodule.
          paths: {
            '@nativescript/core/ui/styling/style-properties': '@nativescript/core',
          },
        },
      },
    },
  }
}
