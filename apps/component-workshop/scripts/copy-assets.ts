import { readFileSync, existsSync, mkdirSync, cpSync } from 'node:fs'
import { resolve, dirname } from 'node:path'

export const sandboxExamples = '@octane-xplat/astryx-sandbox/examples/'

export function copyExampleAssets(files: Iterable<string>, require: NodeJS.Require, outDir: string) {
  const seen = new Set<string>()
  const assets = new Set<string>()

  function inspect(file: string) {
    if (seen.has(file) || !existsSync(file)) {
      return
    }

    seen.add(file)
    const source = readFileSync(file, 'utf8')

    for (const match of source.matchAll(/['"]\/template-assets\/([^'"`]+)['"]/g)) {
      assets.add(match[1])
    }

    for (const match of source.matchAll(/from\s*['"](\.[^'"]+)['"]/g)) {
      const base = resolve(dirname(file), match[1])
      const dependency = [
        base,
        `${base}.web.tsrx`,
        `${base}.tsrx`,
        `${base}.web.ts`,
        `${base}.ts`,
      ].find(existsSync)

      if (dependency) {
        inspect(dependency)
      }
    }
  }

  for (const file of files) {
    inspect(file)
  }

  for (const asset of assets) {
    if (asset.includes('..') || asset.startsWith('/')) {
      throw new Error(`Invalid showcase asset ${asset}`)
    }

    const source = require.resolve(`@octane-xplat/astryx-sandbox/template-assets/${asset}`)
    const destination = resolve(outDir, 'template-assets', asset)
    mkdirSync(dirname(destination), { recursive: true })
    cpSync(source, destination)
  }

  console.log(`Workshop: copied ${assets.size} referenced example assets`)
}
