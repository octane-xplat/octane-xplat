import { createClipPlayback } from './clip-playback'
import type { AudioClipPlayer } from './types'

function unavailable(): never {
  throw new Error('AudioClipPlayer is available on web and macOS')
}

export function createAudioClipPlayer(): AudioClipPlayer {
  return createClipPlayback({
    async unlock() {
      unavailable()
    },
    start: unavailable,
  })
}
