import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { devtoolsWebConfig } from '@octane-xplat/devtools/web-build'
import { defineConfig } from 'vite'

const appRoot = dirname(fileURLToPath(import.meta.url))
const root = join(appRoot, 'preview')

export default defineConfig(async ({ mode }) => {
  const config = await devtoolsWebConfig(appRoot, join(appRoot, 'dist/web-preview'), mode, appRoot)

  const shadowCssPrefix = 'virtual:devtools-floating-css:'
  const floatingStyles = {
    name: 'devtools-floating-preview-styles',
    enforce: 'pre',
    apply: 'serve',
    transform(code, id) {
      if (!/\.[cm]?[jt]s(?:x|rx)?$/.test(id)) {
        return
      }

      // Redirect side-effect stylesheet imports before Vite injects CSS into the page.
      return code.replace(
        /^([ \t]*)import (["'])([^"'\n]+\.css)\2/gm,
        (_match, indent, _quote, source) =>
          `${indent}import ${JSON.stringify(shadowCssPrefix + source)}`,
      )
    },
    async resolveId(source, importer) {
      if (!source.startsWith(shadowCssPrefix)) {
        return
      }

      const resolved = await this.resolve(source.slice(shadowCssPrefix.length), importer)

      if (resolved) {
        return '\0' + shadowCssPrefix + resolved.id + '.mjs'
      }
    },
    load(id) {
      if (!id.startsWith('\0' + shadowCssPrefix)) {
        return
      }

      const source = id.slice(shadowCssPrefix.length + 1, -4) + '?inline'
      const registry = join(root, 'floating-styles.ts')

      return `import css from ${JSON.stringify(source)};
import { shadowStyles } from ${JSON.stringify(registry)};
shadowStyles.push(css);`
    },
  }

  return {
    ...config,
    plugins: mode === 'floating' ? [floatingStyles, ...config.plugins] : config.plugins,
    root,
    server: { host: '127.0.0.1' },
    build: {
      ...config.build,
      rollupOptions: { input: [join(root, 'index.html'), join(root, 'panel.html')] },
    },
  }
})
