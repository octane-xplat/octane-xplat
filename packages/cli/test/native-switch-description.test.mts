import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const require = createRequire(import.meta.url)
const file = require.resolve('@nativescript/core/application/helpers.android.js')

test('Android Core refreshes the localized switch prefix when only the role or checked state changes', () => {
  const source = readFileSync(file, 'utf8')
    .replace(/^import .*;$/gm, '')
    .replace(/^export function /gm, 'function ')
  const applyContentDescription = runInNewContext(
    source + '\napplyContentDescription',
    {
      android: {
        widget: {
          TextView: class {},
          Switch: class {
            getTextOn() {
              return 'Ein'
            }
            getTextOff() {
              return 'Aus'
            }
          },
        },
      },
      androidx: { appcompat: { widget: { Toolbar: class {} } } },
      getNativeApp: () => ({ getApplicationContext: () => ({}) }),
      AccessibilityRole: { Switch: 'switch' },
      AccessibilityState: { Checked: 'checked' },
      Trace: { isEnabled: () => false },
    },
    { filename: file },
  )

  let description: string | null = null
  let writes = 0
  const view = {
    nativeViewProtected: {
      getContentDescription: () => description,
      setContentDescription(value: string | null) {
        description = value
        writes++
      },
    },
    accessibilityRole: 'switch',
    accessibilityState: 'unchecked',
    accessibilityLabel: 'Alerts',
    accessibilityHint: 'Send a sample alert.',
  }
  const labelAndHint = 'Alerts. Send a sample alert.'

  assert.equal(applyContentDescription(view), `Aus. ${labelAndHint}`)
  view.accessibilityState = 'checked'
  assert.equal(applyContentDescription(view), `Ein. ${labelAndHint}`)
  assert.equal(applyContentDescription(view), `Ein. ${labelAndHint}`)
  assert.equal(writes, 2)
  view.accessibilityState = 'unchecked'
  assert.equal(applyContentDescription(view), `Aus. ${labelAndHint}`)
  view.accessibilityRole = 'button'
  assert.equal(applyContentDescription(view), labelAndHint)
  view.accessibilityRole = 'switch'
  assert.equal(applyContentDescription(view), `Aus. ${labelAndHint}`)
})
