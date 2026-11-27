import type { JSX } from 'octane/jsx-runtime'

export interface FastLottieProps {
  /** Immutable UTF-8 Lottie JSON or gzip-compressed Telegram sticker bytes. */
  source: Uint8Array
  className?: string
  style?: JSX.IntrinsicElements['div']['style']
  accessibilityLabel?: string
  autoPlay?: boolean
  loop?: boolean
  playing?: boolean
  /** Controlled position from zero to one. */
  progress?: number
  fit?: 'contain' | 'cover' | 'fill'
  onLoaded?: (event: { duration: number }) => void
  onEnded?: () => void
  onError?: (event: { message: string }) => void
}
