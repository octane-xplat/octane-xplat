/** @jsxImportSource @octane-xplat/jsx */
import { ThinkingOrb } from '@octane-xplat/thinking-orbs'
import { HStack, Text, View } from '@octane-xplat/ui'

export function ThinkingOrbsDemo() @{
  <HStack gap={4}>
    <View>
      <ThinkingOrb state="connecting" />
      <Text>Connecting</Text>
    </View>
    <View>
      <ThinkingOrb state="composing" />
      <Text>Composing</Text>
    </View>
  </HStack>
}
