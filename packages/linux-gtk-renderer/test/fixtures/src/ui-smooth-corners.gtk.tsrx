/** @jsxImportSource @octane-xplat/jsx */
import { Button, SmoothCorners, Stack, View } from '@octane-xplat/ui'
import type { CornerOptions } from '@octane-xplat/ui'

const pill: CornerOptions = { radius: 1000, curve: 'continuous' }
const border = { width: 2, color: '#185abc' }
const shadow = { color: 'rgba(0, 0, 0, 0.6)', opacity: 0.5, offsetY: 4, blur: 4, spread: 2 }
const childStyle = { width: 180, height: 44, backgroundColor: '#00ff00', boxShadow: '0px 0px 2px #123456' } as const

export function App(props: { overflow: 'visible' | 'hidden' | 'clip'; enabled: boolean }) @{
  <View style={{ width: 250, height: 320 }}>
    <View
      id="primitive"
      corners={props.enabled ? pill : undefined}
      style={{
        width: 160,
        height: 48,
        borderWidth: 2,
        borderColor: '#185abc',
        overflow: props.overflow,
        backgroundImage: 'linear-gradient(to right, #123456, #456789)',
        boxShadow: '0px 4px 4px 2px rgba(0, 0, 0, 0.6), inset 0px 0px 2px #fedcba',
      }}
    >
      <View id="primitive-child" style={childStyle} />
    </View>
    <SmoothCorners
      id="standalone"
      className={props.overflow === 'clip' ? 'smooth-corners-rectangular-clip' : undefined}
      corners={pill}
      {border}
      {shadow}
      style={{
        width: 160,
        height: 48,
        backgroundColor: '#e8f0fe',
        overflow: props.overflow === 'clip' ? undefined : props.overflow,
      }}
    >
      <View id="standalone-child" style={childStyle} />
    </SmoothCorners>
    <Stack
      id="scroller"
      isScrollable
      corners={props.enabled ? pill : undefined}
      style={{
        width: 160,
        height: 64,
        borderWidth: 2,
        borderColor: '#185abc',
        overflow: props.overflow,
        backgroundColor: '#e8f0fe',
        boxShadow: '0px 4px 4px 2px #0006',
      }}
    >
      <View id="scroll-content" style={{ width: 140, height: 200, flexShrink: 0, backgroundColor: '#00ff00' }} />
    </Stack>
    <Button
      id="pill"
      label="Save"
      corners={pill}
      className="smooth-pill"
      style={{ width: 160, height: 44, overflow: 'hidden' }}
    />
  </View>
}
