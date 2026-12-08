import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { InlineConfig } from 'vite'
import { devtoolsPanels } from './panels.ts'

const packageRoot = fileURLToPath(new URL('../../', import.meta.url))

async function loadWebTool(project: string, name: string) {
  const require = createRequire(join(project, 'package.json'))
  let entry: string
  try {
    entry = require.resolve(name)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'MODULE_NOT_FOUND') {
      throw error
    }
    // Bun's isolated linker may only expose the tool through octane-xplat.
    const umbrella = createRequire(require.resolve('octane-xplat/package.json'))
    entry = umbrella.resolve(name)
  }
  return import(pathToFileURL(entry).href)
}

/** The toolchain comes from the selected app. The bundled shell and its TS
 *  configuration come from this installed DevTools package. */
export async function devtoolsWebConfig(
  toolsRoot: string,
  outDir: string,
  mode: string,
  project: string | null = null,
  inline = false,
): Promise<InlineConfig> {
  const [{ octane }, { css, boundary, nodeEnvDefine }] = await Promise.all([
    loadWebTool(toolsRoot, '@octanejs/vite-plugin'),
    loadWebTool(toolsRoot, '@octane-xplat/cli/vite'),
  ])

  const root = join(packageRoot, 'src', 'panel')

  return {
    // The package's default tsconfig references generated typecheck projects.
    tsconfig: join(root, 'tsconfig.browser.json'),
    root,
    plugins: [css('web'), ...octane(), boundary('web'), devtoolsPanels({ root: project ?? root })],
    define: {
      ...nodeEnvDefine(mode),
      __XPLAT_DEVTOOLS_PROJECT__: JSON.stringify(project),
      __XPLAT_DEVTOOLS_INLINE__: JSON.stringify(inline),
    },
    base: './',
    build: {
      outDir,
      emptyOutDir: true,
      rollupOptions: { input: join(root, 'index.html') },
    },
    resolve: {
      conditions: ['web'],
      extensions: [
        '.web.tsrx',
        '.tsrx',
        '.web.tsx',
        '.tsx',
        '.web.ts',
        '.mjs',
        '.mts',
        '.ts',
        '.jsx',
        '.js',
        '.json',
      ],
      dedupe: ['octane'],
    },
  }
}

export async function buildDevtoolsWeb(project: string, outDir: string, inline = false) {
  const { build } = await loadWebTool(project, 'vite')
  await build({
    ...(await devtoolsWebConfig(project, outDir, 'production', project, inline)),
    configFile: false,
  })
}
