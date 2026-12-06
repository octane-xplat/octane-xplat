import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, it } from 'node:test'
import { build } from 'vite'
import { css as platformCss } from '../src/css-platform.ts'
import { inlineStylesheets } from '../src/inline-stylesheets.ts'

const dir = mkdtempSync(join(tmpdir(), 'xplat-inline-css-'))

mkdirSync(join(dir, 'src'), { recursive: true })
writeFileSync(
  join(dir, 'src', 'a.css'),
  '@media (min-width: 300px) { .q { width: 10px } }\n@layer base { .a { width: 12px } }\n@platform macos { .m { width: 4px } }\n@platform gtk { .g { width: 6px } }\n@platform web { .w { position: fixed; width: 8px } }\n',
)

writeFileSync(join(dir, 'src', 'b.css'), '.b { padding: 2px 4px }\n')
writeFileSync(
  join(dir, 'src', 'entry.ts'),
  "import './a.css'\nimport './b.css'\nexport const x = 1\n",
)

writeFileSync(
  join(dir, 'src', 'gtk-entry.ts'),
  "import Gtk from 'gi://Gtk?version=4.0'\nimport './a.css'\nexport const g = Gtk.MAJOR_VERSION\n",
)

writeFileSync(
  join(dir, 'src', 'raw-entry.ts'),
  "import cssText from './b.css?raw'\nimport './a.css'\nexport const text = cssText\n",
)

it('collects .css assets, processes them, and prepends one push line to the entry chunk', async () => {
  const out = join(dir, 'out')
  const warnings = []

  await build({
    root: dir,
    logLevel: 'silent',
    plugins: [platformCss('macos'), inlineStylesheets()],
    build: {
      cssCodeSplit: true,
      outDir: out,
      lib: { entry: 'src/entry.ts', formats: ['cjs'], fileName: 'main' },
      rollupOptions: { output: { codeSplitting: false } },
      rolldownOptions: { onwarn: (warning) => warnings.push(warning.message) },
    },
  })

  const files = readdirSync(out)

  assert.ok(!files.some((f) => f.endsWith('.css')), `css assets remain: ${files}`)

  const js = files.find((f) => f.endsWith('.cjs') || f.endsWith('.js'))
  const code = readFileSync(join(out, js), 'utf8')

  const line = code.split('\n')[0]

  assert.ok(line.startsWith('(globalThis.__xplatStylesheets ??= []).push('), line.slice(0, 80))

  const ids = [...line.matchAll(/\["([^"]+)",/g)].map((m) => m[1])

  assert.equal(ids.length, 1, 'lib mode merges css into one asset')

  const payload = JSON.parse('[' + line.match(/\(\["[\s\S]+"\]\);/)[0].slice(1, -2) + ']')
  const cssA = payload.find(([, css]) => css.includes('.a'))[1]

  assert.ok(cssA.includes('width:4dip'), 'px→dip applied')
  assert.ok(cssA.includes('.m'), 'macos block kept')
  assert.doesNotMatch(cssA, /\.w\b/, 'web block stripped')
  assert.doesNotMatch(warnings.join('\n'), /position: fixed\/sticky/)
  assert.ok(cssA.includes('@layer'), 'cascade layer retained')
  assert.ok(cssA.includes('padding:2dip 4dip'), 'second sheet merged + processed')
})

it('prepends the push before ESM imports for the GTK host', async () => {
  const out = join(dir, 'out-gtk')

  await build({
    root: dir,
    logLevel: 'silent',
    plugins: [platformCss('gtk'), inlineStylesheets()],
    build: {
      cssCodeSplit: true,
      outDir: out,
      lib: { entry: 'src/gtk-entry.ts', formats: ['es'], fileName: 'app' },
      rollupOptions: {
        external: (id) => id.startsWith('gi://'),
        output: { inlineDynamicImports: true },
      },
    },
  })

  const files = readdirSync(out)

  assert.ok(!files.some((f) => f.endsWith('.css')), `css assets remain: ${files}`)

  const js = files.find((f) => f.endsWith('.js') || f.endsWith('.mjs'))
  const code = readFileSync(join(out, js), 'utf8')

  const lines = code.split('\n')

  assert.ok(
    lines[0].startsWith('(globalThis.__xplatStylesheets ??= []).push('),
    lines[0].slice(0, 80),
  )

  assert.match(
    code,
    /from\s+["']gi:\/\/Gtk\?version=4\.0["']/,
    'gi:// import survived after the prepended push',
  )

  const payload = JSON.parse('[' + lines[0].match(/\(\["[\s\S]+"\]\);/)[0].slice(1, -2) + ']')
  const cssA = payload.find(([, css]) => css.includes('.a'))[1]

  assert.ok(cssA.includes('width:6dip'), 'px→dip applied to the gtk block')
  assert.ok(cssA.includes('.g'), 'gtk block kept')
  assert.ok(!cssA.includes('.w {'), 'web block stripped')

  const cssQ = payload.find(([, css]) => css.includes('.q'))[1]

  assert.ok(cssQ.includes('@media'), 'media rule kept')
  assert.ok(cssQ.includes('300px') && !cssQ.includes('300dip'), `media prelude keeps px: ${cssQ}`)
  assert.ok(cssQ.includes('width:10dip'), 'media body still px→dip')
})

it('leaves ?raw css imports as text wrappers instead of parsing them as css', async () => {
  const out = join(dir, 'out-raw')

  await build({
    root: dir,
    logLevel: 'silent',
    plugins: [platformCss('gtk'), inlineStylesheets()],
    build: {
      cssCodeSplit: true,
      outDir: out,
      lib: { entry: 'src/raw-entry.ts', formats: ['cjs'], fileName: 'main' },
      rollupOptions: { output: { codeSplitting: false } },
    },
  })

  const js = readdirSync(out).find((f) => f.endsWith('.cjs') || f.endsWith('.js'))
  const code = readFileSync(join(out, js), 'utf8')

  assert.ok(code.includes('padding: 2px 4px'), `raw css text preserved unprocessed: ${code}`)
})

it('preserves ordinary cascade layers through desktop per-file and emitted CSS delivery', async () => {
  const platform = platformCss('macos')

  const out = join(dir, 'out-layered')

  await build({
    root: dir,
    logLevel: 'silent',
    plugins: [platform, inlineStylesheets()],
    build: {
      cssCodeSplit: true,
      cssMinify: false,
      outDir: out,
      lib: { entry: 'src/entry.ts', formats: ['cjs'], fileName: 'main' },
      rollupOptions: { output: { codeSplitting: false } },
    },
  })

  const js = readdirSync(out).find((file) => file.endsWith('.js') || file.endsWith('.cjs'))
  const line = readFileSync(join(out, js), 'utf8').split('\n')[0]
  const payload = JSON.parse('[' + line.match(/\(\["[\s\S]+"\]\);/)[0].slice(1, -2) + ']')
  const css = payload.map(([, text]) => text).join('\n')

  assert.match(css, /@layer base/)
  assert.match(css, /width: 12dip/)
  assert.match(css, /300px/)
  assert.doesNotMatch(css, /300dip/)
})

it('warns about unsupported AppKit declarations after platform filtering', () => {
  const source = `
    @platform web { .web { width: max-content; display: inline-flex } }
    .text::before { content: "width: max-content; display: inline-flex" }
    .panel { width: max-content }
    .row { display: inline-flex; width: max-content }
  `
  const warnings: string[] = []
  const context = { warn: (message: string) => warnings.push(message) }
  const macos = platformCss('macos')
  const appKit = inlineStylesheets('nativescript')
  const filtered = macos.api.filter(source)
  const delivered = appKit.transform.call(context, filtered, 'menu.css')
  appKit.transform.call(context, filtered, 'menu.css')

  assert.match(delivered, /\.panel \{ width: max-content \}/)
  assert.match(delivered, /\.row \{ display: inline-flex/)
  assert.doesNotMatch(delivered, /\.web \{/)
  assert.deepEqual(warnings.map((message) => message.split(' is unsupported')[0]), [
    'menu.css: width: max-content',
    'menu.css: display: inline-flex',
  ])

  warnings.length = 0
  const webOnly = macos.api.filter(source.split('.panel')[0])
  appKit.transform.call(context, webOnly, 'web-only.css')
  inlineStylesheets().transform.call(context, source, 'gtk.css')
  assert.deepEqual(warnings, [])
})

after(() => {
  rmSync(dir, { recursive: true, force: true })
})
