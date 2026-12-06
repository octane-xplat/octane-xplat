/** @jsxImportSource @octane-xplat/jsx */
import { registerStylesheet } from '@octane-xplat/macos-appkit'
import { CTFontCopyVariation, NSFontAttributeName, NSNumber } from '@octane-xplat/platform/macos'
import { Button, Text, VStack } from '@octane-xplat/ui'
import type { ProbeContext } from '../../../../tools/probe/context'

function Footer() @{
  <VStack>
    <Button id="footer-button" className="footer-button">
      <Text id="button-caption">Stop generating</Text>
    </Button>
    <VStack className="footer-copy">
      <Text id="footer-text">Saved<Text> list</Text></Text>
    </VStack>
  </VStack>
}

export async function run(ctx: ProbeContext) {
  registerStylesheet(
    'weight-fixture',
    `.footer-button, .footer-copy { font-family: system-ui; }
    .footer-button { font-size: 14px; font-weight: 650; }
    .footer-copy { font-weight: 450; }`,
  )
  ctx.onCleanup(() => registerStylesheet('weight-fixture', ''))
  await ctx.mount(Footer)
  const text = await ctx.waitFor(() => ctx.find('footer-text'))
  const caption = ctx.find('button-caption')
  const attributed = text.attributedStringValue
  ctx.assert('nested Text run mounted', String(attributed.string), 'Saved list')
  const textFont = attributed.attributeAtIndexEffectiveRange(NSFontAttributeName, 6, null)

  const weightAxis = NSNumber.numberWithUnsignedInt(0x77676874)
  ctx.assert(
    'Button caption uses weight 650',
    Number(CTFontCopyVariation(caption.font)?.objectForKey(weightAxis)),
    650,
  )
  ctx.assert(
    'Nested Text inherits weight 450',
    Number(CTFontCopyVariation(textFont)?.objectForKey(weightAxis)),
    450,
  )
}
