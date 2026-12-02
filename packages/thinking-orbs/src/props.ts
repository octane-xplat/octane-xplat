import type { Canvas2DProps } from '@octane-xplat/canvas'

export type OrbState =
  | 'working'
  | 'searching'
  | 'solving'
  | 'listening'
  | 'connecting'
  | 'weaving'
  | 'composing'
  | 'breathing'
  | 'shaping'

/** Two separately tuned presets, in CSS pixels or native layout units. */
export type OrbSize = 20 | 64
export type OrbTheme = 'auto' | 'dark' | 'light'

export interface ThinkingOrbProps extends Pick<Canvas2DProps, 'className' | 'id' | 'style'> {
  /** Defaults to working. */
  state?: OrbState
  /** Defaults to 64. */
  size?: OrbSize
  /** Auto follows the app's resolved Xplat theme. */
  theme?: OrbTheme
  /** Multiplier on the preset speed. Defaults to 1. Zero freezes the orb. */
  speed?: number
  /** Freeze the current frame until playback resumes. */
  paused?: boolean
  /** Override the accessible label associated with the current state. */
  accessibilityLabel?: string
}
