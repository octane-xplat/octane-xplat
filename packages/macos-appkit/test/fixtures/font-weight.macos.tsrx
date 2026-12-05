/** @jsxImportSource @octane-xplat/jsx */
import { registerStylesheet } from '@octane-xplat/macos-appkit'
import {
  NSFont,
  NSFontAttributeName,
  NSFontWeightMedium,
  NSFontWeightRegular,
} from '@octane-xplat/platform/macos'
import { Button, Text, VStack } from '@octane-xplat/ui'
import type { ProbeContext } from '../../../../tools/probe/context'

function Footer() @{
  <VStack>
    <Button id="footer-button" className="footer-button">
      <Text id="button-caption">Save</Text>
    </Button>
    <VStack className="footer-copy">
      <Text id="footer-text">Saved<Text> list</Text></Text>
    </VStack>
  </VStack>
}

export async function run(ctx: ProbeContext) {
  registerStylesheet(
    'weight-fixture',
    '.footer-button, .footer-copy { font-family: system-ui; font-weight: 450; }',
  )
  ctx.onCleanup(() => registerStylesheet('weight-fixture', ''))
  await ctx.mount(Footer)
  const text = await ctx.waitFor(() => ctx.find('footer-text'))
  const caption = ctx.find('button-caption')
  const attributed = text.attributedStringValue
  ctx.assert('nested Text run mounted', String(attributed.string), 'Saved list')
  const textFont = attributed.attributeAtIndexEffectiveRange(NSFontAttributeName, 6, null)

  for (const [name, font] of [
    ['Button class', caption.font],
    ['inherited Text run', textFont],
  ]) {
    const medium = NSFont.systemFontOfSizeWeight(font.pointSize, NSFontWeightMedium)
    const regular = NSFont.systemFontOfSizeWeight(font.pointSize, NSFontWeightRegular)
    ctx.assert(name + ' selects Medium', font.isEqual(medium), true)
    ctx.assert(name + ' differs from Regular', font.isEqual(regular), false)
  }
  ctx.record('nativeFontNames', {
    button: String(caption.font.fontName),
    textRun: String(textFont.fontName),
  })
}
