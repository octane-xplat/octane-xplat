/** @jsxImportSource @octane-xplat/jsx */
import './line-height.css'
import { runMacOSApp } from '@octane-xplat/macos-appkit/host'
import { registerDevAction } from '@octane-xplat/platform/dev-actions'
import { createLayoutSurface, measureLayout } from '@octane-xplat/platform/layout-testing'
import { Text, View } from '@octane-xplat/ui'
import type { UniversalComponent } from 'octane/universal'

const contentSize = { width: 1100, height: 760 }
const inlineLineHeight = 21
const targets = {
  length: 'length',
  unitless: 'unitless',
  inherited: 'inherited',
  inline: 'inline',
  formatted: 'formatted',
  calculated: 'calculated',
}

function LineHeightFixture() {
  return (
    <View>
      <Text id="length" className="fixture-line-height fixture-line-height--length">
        List label
      </Text>
      <Text id="unitless" className="fixture-line-height fixture-line-height--unitless">
        List label
      </Text>
      <View className="fixture-line-height--unitless" style={{ fontSize: 20 }}>
        <Text id="inherited" className="fixture-line-height">
          List label
        </Text>
      </View>
      <Text id="inline" className="fixture-line-height" style={{ lineHeight: inlineLineHeight }}>
        List label
      </Text>
      <Text id="formatted" className="fixture-line-height fixture-line-height--unitless">
        <Text style={{ fontSize: 16 }}>List label</Text>
      </Text>
      <Text id="calculated" className="fixture-line-height fixture-line-height--calculated">
        List label
      </Text>
    </View>
  )
}

runMacOSApp({ title: 'AppKit line height fixture', size: contentSize }, ({ root, contentView }) => {
  root.render(LineHeightFixture as UniversalComponent, {})

  const action = registerDevAction({
    id: 'fixture.line-height.measure',
    title: 'Measure line height',
    description: 'Compare AppKit label frames for fixed and font-relative line heights.',
    effects: { summary: 'Reads the AppKit layout', appState: false },
    input: { fields: { revision: { type: 'string' } } },
    result: { fields: { passed: { type: 'boolean' }, snapshot: { type: 'object' } } },
    async run({ revision }) {
      const snapshot = await measureLayout(createLayoutSurface(contentView), {
        scenario: 'appkit-line-height',
        checkpoint: 'initial',
        fixture: 'appkit-line-height',
        source: { revision: String(revision), build: 'macos-dev' },
        contentSize,
        targets,
        facets: ['frame', 'fontSize', 'text'],
      })

      const passed =
        snapshot.issues.length === 0 &&
        Object.keys(targets).every((key) => {
          const reading = snapshot.nodes[key]?.reading

          return (
            reading?.fontSize === 14 &&
            reading.text === 'List label' &&
            reading.frame?.height === 21
          )
        })

      return { passed, snapshot }
    },
  })

  return () => action.dispose()
})
