import { createClipPlayback } from './clip-playback'
import type { AudioClipPlayer } from './types'

export function createAudioClipPlayer(): AudioClipPlayer {
  let context: AudioContext | undefined
  let retireUnlock: (() => void) | undefined
  const disposed = new Promise<void>((resolve) => {
    retireUnlock = resolve
  })

  function requireRunningContext() {
    if (context?.state !== 'running') {
      throw new Error('Call AudioClipPlayer.unlock() from a user gesture before playback')
    }
    return context
  }

  return createClipPlayback({
    async unlock() {
      if (typeof AudioContext === 'undefined') {
        throw new Error('Web Audio is unavailable')
      }
      context ??= new AudioContext()
      if (context.state === 'running') {
        return
      }

      await Promise.race([
        context.resume(),
        disposed.then(() => {
          throw new Error('AudioClipPlayer is disposed')
        }),
      ])
    },
    async start(clip, playback) {
      const activeContext = requireRunningContext()
      let buffer: AudioBuffer
      if (clip.kind === 'encoded') {
        buffer = await activeContext.decodeAudioData(clip.bytes.buffer)
      } else {
        buffer = activeContext.createBuffer(1, clip.samples.length, clip.sampleRate)
        buffer.copyToChannel(clip.samples, 0)
      }

      if (!playback.isCurrent()) {
        return
      }
      // The browser may suspend output while decoding. A fresh gesture can retry.
      requireRunningContext()
      const source = activeContext.createBufferSource()
      let started = false
      playback.release = (stop) => {
        source.onended = null
        try {
          if (stop && started) {
            source.stop()
          }
        } finally {
          source.disconnect()
        }
      }
      source.buffer = buffer
      source.onended = playback.end
      source.connect(activeContext.destination)
      source.start()
      started = true
    },
    async dispose() {
      retireUnlock?.()
      const activeContext = context
      context = undefined
      if (activeContext && activeContext.state !== 'closed') {
        await activeContext.close()
      }
    },
  })
}
