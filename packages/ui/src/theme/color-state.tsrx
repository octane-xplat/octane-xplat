import { useEffect, useLazyRef, useRef, useState } from 'octane'
import { clampHsb, hsbForValue, hsbToHex, normalizeHex, type Hsb } from './color'
import type { ColorValueProps } from '../props'

const DEFAULT_PLAIN = '#000000'
const MAX_PENDING_SAMPLES = 32

export interface ColorState {
  hsb: Hsb
  hex: string
  /** Commit a continuous change (drag step, keyboard step): updates the
   *  controlled value via onChange; stores it when uncontrolled. */
  set: (hsb: Hsb) => void
  /** Commit a hex string — keeps the working hue when achromatic. */
  setHex: (hex: string) => void
  /** Commit the final gesture sample, or the live hex for other edits. */
  end: (hsb?: Hsb) => void
}

/** Controlled/uncontrolled color state in HSB. Holds its own working copy so
 *  a drag keeps its precise coordinates when a controlled caller echoes the
 *  rounded hex. A different incoming value still resyncs the controls. */
export function useColorState(props: ColorValueProps, defaultValue?: string): ColorState {
  const initial = () =>
    hsbForValue(
      null,
      normalizeHex(props.value ?? props.defaultValue ?? defaultValue ?? DEFAULT_PLAIN) ??
        DEFAULT_PLAIN,
    )

  const [hsb, setHsb] = useState<Hsb>(initial)
  // Live copy for end(): the state read inside a host-bound pan callback can
  // be one render stale; the ref always carries the latest.
  const live = useRef(hsb)
  const pending = useLazyRef(() => new Map<string, Hsb>())

  live.current = hsb

  const normalized = normalizeHex(props.value)

  useEffect(() => {
    if (!normalized) {
      pending.current.clear()
      return
    }

    const sample = pending.current.get(normalized)
    if (sample) {
      setHsb(sample)
      return
    }

    pending.current.clear()
    if (normalized !== hsbToHex(live.current)) {
      setHsb(hsbForValue(live.current, normalized))
    }
  }, [normalized])

  const set = (next: Hsb) => {
    next = clampHsb(next)
    const hex = hsbToHex(next)
    live.current = next
    if (props.value === undefined || normalized === hex) {
      setHsb(next)
    }

    if (normalized) {
      // A controlled parent can echo several earlier samples after the latest pointer event.
      const samples = pending.current
      samples.delete(hex)
      samples.set(hex, next)
      if (samples.size > MAX_PENDING_SAMPLES) {
        const oldest = samples.keys().next()
        if (!oldest.done) samples.delete(oldest.value)
      }
    }

    props.onChange?.(hex)
  }

  // Hex commit path (ColorField): goes through hsbForValue so achromatic
  // input keeps the working hue.
  const setHex = (hex: string) => set(hsbForValue(live.current, hex))
  const end = (hsb?: Hsb) => props.onChangeEnd?.(hsbToHex(hsb ?? live.current))

  return { hsb, hex: hsbToHex(hsb), set, setHex, end }
}
