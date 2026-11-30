/** @jsxImportSource @octane-xplat/jsx */
import 'octane/signals'
import { mergeStyle, styleRecord } from '../../internal/layout/style-merge'
import { useMemo, useCallback, useRef } from 'octane'
import type { ColorAreaProps } from '../../props'
import type { ColorAreaViewProps } from '../../internal-props'
import { refList } from '../../internal/accessibility/ref-list'
import { useMeasure$ } from '../layout/useMeasure.tsrx'
import { useColorAreaPan } from './use-color-area-pan.tsrx'
import { useKeyboard } from '../../internal/keyboard/use-keyboard.macos'
import { nativeAccessibilityRole } from '../../internal/accessibility/native-accessibility'
import { LinearGradient } from '../media/LinearGradient.tsrx'
import { clampHsb, hsbToHex, type Hsb } from '../../theme/color'
import { useColorState } from '../../theme/color-state.tsrx'

const THUMB = 16

/** Internal 2D area view — saturation left→right, brightness top→bottom.
 *  Arrows step 0.01 (Shift 0.1)
 *  on the matching channel, assistive increment/decrement steps brightness
 *  by 0.05. */
export function ColorAreaView(props: ColorAreaViewProps): unknown @{
  const measure = useMeasure$()
  const host = useRef<any>(null)
  const latest = useRef(props)

  latest.current = props

  // Stable ref identity: a fresh callback each render would rebind
  // useMeasure$ (null → el), reset bounds, and re-render forever.
  const bindHost = useCallback((el: any) => {
    host.current = el
    measure.ref(el)
  }, [])

  const w = measure.bounds$.get()?.width ?? 0
  const h = measure.bounds$.get()?.height ?? 0
  const { s, b } = props.hsb

  const focusHost = () => {
    const target = host.current

    if (target && !latest.current.isDisabled) {
      target.window?.makeFirstResponder(target)
    }
  }

  const input = useColorAreaPan(props, () => ({ width: w, height: h }), focusHost)

  // Committed adjustment shared by arrow keys and assistive actions — reads
  // the latest props so retained handlers never replay a stale hsb.
  const move = (next: Partial<Hsb>) => {
    const current = latest.current

    if (current.isDisabled) {
      return
    }

    current.onHsb(clampHsb({ ...current.hsb, ...next }))
    current.onHsbEnd()
  }

  const adjust = (dir: number) => move({ b: latest.current.hsb.b + dir * 0.05 })

  const { keyboardProps } = useKeyboard({
    onKeyDown: (event) => {
      const current = latest.current

      if (
        current.isDisabled ||
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return
      }

      const step = event.shiftKey ? 0.1 : 0.01
      let ds = 0,
        db = 0

      switch (event.key) {
        case 'ArrowRight':
          ds = step
          break
        case 'ArrowLeft':
          ds = -step
          break
        case 'ArrowUp':
          db = step
          break
        case 'ArrowDown':
          db = -step
          break
        default:
          return
      }

      event.preventDefault()
      move({ s: current.hsb.s + ds, b: current.hsb.b + db })
    },
  })

  const inputRef = useMemo(() => refList(bindHost, input.ref), [bindHost, input.ref])

  const thumbX = Math.min(Math.max(s * w - THUMB / 2, 0), Math.max(w - THUMB, 0))
  const thumbY = Math.min(Math.max((1 - b) * h - THUMB / 2, 0), Math.max(h - THUMB, 0))

  <masonview
    id={props.id}
    className={['vx-color-area', props.className]}
    style={mergeStyle({ display: 'grid', height: 160 }, styleRecord(props.style))}
    accessibilityRole={nativeAccessibilityRole('adjustable')}
    accessibilityLabel={props.accessibilityLabel ?? 'color'}
    accessibilityValue={String(Math.round(b * 100))}
    accessibilityMinValue={0}
    accessibilityMaxValue={100}
    accessibilityValueDescription={`saturation ${Math.round(s * 100)}%, brightness ${Math.round(b * 100)}%`}
    accessibilityState={{ disabled: Boolean(props.isDisabled) }}
    disabled={props.isDisabled}
    {...keyboardProps}
    onTap={props.shouldSelectOnPress ? undefined : focusHost}
    onAccessibilityIncrement={props.isDisabled ? undefined : () => adjust(1)}
    onAccessibilityDecrement={props.isDisabled ? undefined : () => adjust(-1)}
    onPan={input.onPan}
    ref={inputRef}
  >
    <masonview
      style={mergeStyle(
        { display: 'flex' },
        {
          backgroundColor: hsbToHex({ h: props.hsb.h, s: 1, b: 1 }),
          position: 'absolute',
          left: 0,
          top: 0,
          width: '100%',
          height: '100%',
        },
      )}
    />
    <LinearGradient
      colors={['#ffffff', 'rgba(255,255,255,0)']}
      direction="horizontal"
      style={{
        display: 'flex',
        position: 'absolute',
        left: 0,
        top: 0,
        width: '100%',
        height: '100%',
      }}
    />
    <LinearGradient
      colors={['rgba(0,0,0,0)', '#000000']}
      direction="vertical"
      style={{
        display: 'flex',
        position: 'absolute',
        left: 0,
        top: 0,
        width: '100%',
        height: '100%',
      }}
    />
    <masonview
      style={mergeStyle(
        { display: 'flex' },
        {
          width: THUMB,
          height: THUMB,
          borderRadius: THUMB / 2,
          borderWidth: 2,
          borderColor: '#ffffff',
          backgroundColor: hsbToHex(props.hsb),
          left: thumbX,
          top: thumbY,
          position: 'absolute',
        },
      )}
    />
  </masonview>
}

export function ColorArea(props: ColorAreaProps): unknown @{
  const color = useColorState(props, '#ff0000')

  <ColorAreaView
    hsb={color.hsb}
    onHsb={color.set}
    onHsbEnd={color.end}
    shouldSelectOnPress={props.shouldSelectOnPress}
    isDisabled={props.isDisabled}
    id={props.id}
    testID={props.testID}
    className={props.className}
    style={props.style}
    accessibilityLabel={props.accessibilityLabel}
  />
}
