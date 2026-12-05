import type { AudioClip, AudioClipPlayer } from './types'

type ClipData =
  | { kind: 'encoded'; bytes: Uint8Array<ArrayBuffer> }
  | { kind: 'pcm'; samples: Float32Array<ArrayBuffer>; sampleRate: number }

type Outcome = Awaited<ReturnType<AudioClipPlayer['play']>>

interface Playback {
  isCurrent(): boolean
  end(): void
  fail(error: unknown): void
  release?: (stop: boolean) => void
}

interface ClipOutput {
  unlock(): Promise<void>
  start(clip: ClipData, playback: Playback): void | Promise<void>
  dispose?(): Promise<void>
}

function copyClip(clip: AudioClip): ClipData {
  if (clip.kind === 'encoded') {
    if (!(clip.bytes instanceof Uint8Array) || !clip.bytes.length) {
      throw new TypeError('An encoded audio clip needs nonempty Uint8Array bytes')
    }
    return { kind: 'encoded', bytes: new Uint8Array(clip.bytes) }
  }

  const { sampleRate, samples } = clip
  if (
    !Number.isInteger(sampleRate) ||
    sampleRate < 8000 ||
    sampleRate > 96000 ||
    !(samples instanceof Float32Array) ||
    !samples.length
  ) {
    throw new TypeError(
      'A PCM clip needs mono Float32Array samples and an integer rate from 8000 to 96000 Hz',
    )
  }

  const copy = new Float32Array(samples)
  if (!copy.every(Number.isFinite)) {
    throw new TypeError('PCM samples must be finite')
  }

  return { kind: 'pcm', samples: copy, sampleRate }
}

export function createClipPlayback(output: ClipOutput): AudioClipPlayer {
  let cancel: (() => void) | undefined
  let disposal: Promise<void> | undefined

  function ensureActive() {
    if (disposal) {
      throw new Error('AudioClipPlayer is disposed')
    }
  }

  return {
    async unlock() {
      ensureActive()
      await output.unlock()
    },
    async play(clip) {
      ensureActive()
      const data = copyClip(clip)
      cancel?.()

      return new Promise<Outcome>((resolve, reject) => {
        function stop() {
          settle('stopped')
        }

        function settle(result: Outcome | Error) {
          if (cancel !== stop) {
            return
          }

          cancel = undefined
          const release = playback.release
          playback.release = undefined
          try {
            release?.(result !== 'ended')
          } catch (error) {
            reject(result instanceof Error ? result : error)
            return
          }

          if (result instanceof Error) {
            reject(result)
          } else {
            resolve(result)
          }
        }

        function fail(error: unknown) {
          settle(error instanceof Error ? error : new Error(String(error)))
        }

        const playback: Playback = {
          isCurrent: () => cancel === stop,
          end: () => settle('ended'),
          fail,
        }
        cancel = stop

        try {
          void Promise.resolve(output.start(data, playback)).catch(fail)
        } catch (error) {
          fail(error)
        }
      })
    },
    stop() {
      cancel?.()
    },
    dispose() {
      if (!disposal) {
        // Mark the player disposed before running synchronous backend cleanup.
        disposal = Promise.resolve().then(() => output.dispose?.())
        cancel?.()
      }
      return disposal
    },
  }
}
