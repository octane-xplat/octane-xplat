import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { createEditorTokenFile } from '../../src/vite/editor-tokens.ts'

test('author tokens only in the opted-in theme and preserve existing semantic overrides', (t) => {
  const root = fs.mkdtempSync(path.join(process.cwd(), '.test-tokens-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const name = 'devtools.tokens.json'
  fs.writeFileSync(
    path.join(root, name),
    JSON.stringify({
      semanticTokens: {
        colors: { text: { value: { base: 'token(colors.system.500)', _dark: 'white' } } },
      },
    }),
  )
  const source = createEditorTokenFile(root, name)
  source.write(
    {
      type: 'editorTokenWrite',
      category: 'colors',
      name: 'brand.500',
      value: '#336699',
      semantic: false,
    },
    source.list(),
  )
  source.write(
    {
      type: 'editorTokenWrite',
      category: 'fonts',
      name: 'title',
      value: 'system-ui',
      semantic: false,
    },
    source.list(),
  )
  source.write(
    {
      type: 'editorTokenWrite',
      category: 'colors',
      name: 'text',
      value: 'token(colors.brand.500)',
      semantic: true,
    },
    source.list(),
  )
  assert.deepEqual(
    JSON.parse(fs.readFileSync(path.join(root, name), 'utf8')).semanticTokens.colors.text.value,
    {
      base: 'token(colors.brand.500)',
      _dark: 'white',
    },
  )
  assert(source.list().fonts.some((token) => token.name === 'title' && token.writable))
  assert.throws(
    () =>
      source.write(
        {
          type: 'editorTokenWrite',
          category: 'colors',
          name: 'constructor.bad',
          value: '#336699',
          semantic: false,
        },
        source.list(),
      ),
    /dot-separated/,
  )
  assert.throws(() => createEditorTokenFile(root, '../tokens.json'), /inside the project/)
})
