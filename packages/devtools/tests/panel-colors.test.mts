import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parsePlatformCss } from '../../cli/src/css-platform.ts'

const stylesheet = readFileSync(new URL('../src/panel/panel.css', import.meta.url), 'utf8')
const colorProperty =
  /^(?:[\w-]*color|background(?:-image)?|border(?:-(?:top|right|bottom|left))?|outline|box-shadow|text-shadow|fill|stroke)$/

for (const platform of ['web', 'macos'] as const) {
  test(`DevTools panel colors are paired on ${platform}`, () => {
    const css = parsePlatformCss(stylesheet, platform, 'panel.css')
    const light = new Set<string>()
    const dark = new Set<string>()
    const used = new Set<string>()

    css.walkDecls((declaration) => {
      const { prop, value, parent } = declaration

      if (prop.startsWith('--dt-color-')) {
        const media = parent?.parent
        const palette =
          media?.type === 'atrule' &&
          media.name === 'media' &&
          media.params === '(prefers-color-scheme: dark)'
            ? dark
            : light

        palette.add(prop)
      } else if (colorProperty.test(prop) && !/^(?:inherit|currentcolor|none)$/i.test(value)) {
        const tokens = [...value.matchAll(/var\((--dt-color-[\w-]+)\)/g)]

        assert.ok(tokens.length, `${prop}: ${value} must use a paired color token`)
        for (const [, token] of tokens) {
          used.add(token)
        }
      }
    })

    assert.ok(used.size > 0)
    assert.deepEqual(dark, light, 'the palettes must define the same tokens')
    for (const token of used) {
      assert.ok(light.has(token), `${token} must be defined in both palettes`)
    }
  })
}
