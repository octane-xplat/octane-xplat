/** @jsxImportSource @octane-xplat/jsx */
import { Button, SmoothCorners, View } from '@octane-xplat/ui'
import type { CornerOptions } from '@octane-xplat/ui'

const pill: CornerOptions = { radius: 1000, curve: 'continuous' }
const border = { width: 2, color: '#185abc' }
const shadow = { offsetX: 0, offsetY: 4, blur: 4, spread: 2 }
const childStyle = { width: 160, height: 44, backgroundColor: '#00ff00' } as const

export function App(props: { hidden: boolean; enabled: boolean }) @{
  <View style={{ width: 250, height: 260 }}>
    <View
      id="primitive"
      corners={props.enabled ? pill : undefined}
      style={{
        width: 160,
        height: 48,
        borderWidth: 2,
        borderColor: '#185abc',
        overflow: props.hidden ? 'hidden' : 'visible',
        backgroundImage: 'linear-gradient(to right, #123456, #456789)',
        boxShadow: '0px 4px 4px 2px rgba(0, 0, 0, 0.6), inset 0px 0px 2px #fedcba',
      }}
    >
      <View id="primitive-child" style={childStyle} />
    </View>
    <SmoothCorners
      id="standalone"
      corners={pill}
      {border}
      {shadow}
      style={{
        width: 160,
        height: 48,
        backgroundColor: '#e8f0fe',
        overflow: props.hidden ? 'hidden' : 'visible',
      }}
    >
      <View id="standalone-child" style={childStyle} />
    </SmoothCorners>
    <Button
      id="pill"
      label="Save"
      corners={pill}
      className="smooth-pill"
      style={{ width: 160, height: 44, overflow: 'hidden' }}
    />
  </View>
}
