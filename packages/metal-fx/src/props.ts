import type { ViewProps } from '@octane-xplat/ui'

/** Named metal palette. */
export type MetalFxPreset = 'chromatic' | 'silver' | 'gold'
/** Palette color scheme or the system preference. */
export type MetalFxTheme = 'auto' | 'dark' | 'light'
/** Ring thickness and sampling defaults. */
export type MetalFxVariant = 'button' | 'circle'

/** Configure the ring and its frame. The wrapped control owns input and focus.
 * @example
 * ```tsx
 * import { MetalFx } from '@octane-xplat/metal-fx'
 * import { Button } from '@octane-xplat/ui'
 *
 * <MetalFx preset="gold">
 *   <Button label="Upgrade to Pro" />
 * </MetalFx>
 * ```
 */
export interface MetalFxProps extends ViewProps {
  /** Palette for this ring. @default 'chromatic' */
  preset?: MetalFxPreset
  /** Color scheme for the palette. Auto follows the system color scheme. @default 'auto' */
  theme?: MetalFxTheme
  /** Effect opacity from zero to one. @default 1 */
  strength?: number
  /** Freeze the animation at its current phase. */
  paused?: boolean
  /** Set the ring's thickness and pattern scale. @default 'button' */
  variant?: MetalFxVariant
  /** Ring corner radius in logical units. Defaults to half the shorter side. */
  borderRadius?: number
  /** Multiply ring thickness and pattern scale. @default 1 */
  scale?: number
}
