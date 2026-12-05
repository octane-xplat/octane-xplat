import type { NSData as NativeData, NSError } from '@octane-xplat/platform/macos'
import { createClipPlayback } from './clip-playback'
import type { AudioClipPlayer } from './types'

interface ClipDelegate {
  complete?: (success: boolean, error?: string) => void
}

interface NativePlayer {
  delegate: ClipDelegate | null
  prepareToPlay(): boolean
  play(): boolean
  stop(): void
}

// The generated SDK delegate setter is non-nullable. AVAudioPlayer accepts nil
// to detach a delegate. Keep that native lifetime contract local to this leaf.
declare const AVAudioPlayer: {
  alloc(): { initWithDataError(data: NativeData, error: null): NativePlayer | null }
}
declare const NSData: {
  dataWithBytesLength(bytes: Uint8Array, length: number): NativeData
}
declare const NSObject: typeof import('@octane-xplat/platform/macos').NSObject
declare const NativeClass: typeof import('@octane-xplat/platform/macos').NativeClass
declare const AVAudioPlayerDelegate: typeof import('@octane-xplat/platform/macos').AVAudioPlayerDelegate

function registerDelegate() {
  class XplatAudioClipDelegate extends NSObject implements ClipDelegate {
    static ObjCProtocols = [AVAudioPlayerDelegate]

    declare complete?: ClipDelegate['complete']

    audioPlayerDidFinishPlayingSuccessfully(_player: NativePlayer, success: boolean) {
      this.complete?.(success)
    }

    audioPlayerDecodeErrorDidOccurError(_player: NativePlayer, error: NSError | null) {
      this.complete?.(false, error?.localizedDescription)
    }
  }

  // The host discovers protocol selectors via enumerable prototype methods.
  for (const method of [
    'audioPlayerDidFinishPlayingSuccessfully',
    'audioPlayerDecodeErrorDidOccurError',
  ]) {
    Object.defineProperty(XplatAudioClipDelegate.prototype, method, { enumerable: true })
  }
  NativeClass(XplatAudioClipDelegate)
  return XplatAudioClipDelegate
}

let Delegate: ReturnType<typeof registerDelegate> | undefined

function assertSupported() {
  if (
    typeof AVAudioPlayer === 'undefined' ||
    typeof AVAudioPlayerDelegate === 'undefined' ||
    typeof NSData === 'undefined' ||
    typeof NSObject === 'undefined' ||
    typeof NativeClass !== 'function'
  ) {
    throw new Error('AppKit in-memory audio is unavailable')
  }
}

function floatWave(samples: Float32Array, sampleRate: number): Uint8Array<ArrayBuffer> {
  const headerSize = 58
  const dataSize = samples.byteLength
  if (dataSize > 0xffffffff - (headerSize - 8)) {
    throw new RangeError('PCM clip is too large for WAV')
  }

  const bytes = new Uint8Array(headerSize + dataSize)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, 0x52494646) // RIFF
  view.setUint32(4, bytes.length - 8, true)
  view.setUint32(8, 0x57415645) // WAVE
  view.setUint32(12, 0x666d7420) // fmt
  view.setUint32(16, 18, true)
  view.setUint16(20, 3, true) // IEEE floating point
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * Float32Array.BYTES_PER_ELEMENT, true)
  view.setUint16(32, Float32Array.BYTES_PER_ELEMENT, true)
  view.setUint16(34, 32, true)
  view.setUint16(36, 0, true) // Additional format bytes
  view.setUint32(38, 0x66616374) // fact
  view.setUint32(42, 4, true)
  view.setUint32(46, samples.length, true)
  view.setUint32(50, 0x64617461) // data
  view.setUint32(54, dataSize, true)
  for (let frame = 0; frame < samples.length; frame++) {
    view.setFloat32(headerSize + frame * Float32Array.BYTES_PER_ELEMENT, samples[frame]!, true)
  }
  return bytes
}

export function createAudioClipPlayer(): AudioClipPlayer {
  return createClipPlayback({
    async unlock() {
      assertSupported()
    },
    start(clip, playback) {
      assertSupported()
      const bytes = clip.kind === 'encoded' ? clip.bytes : floatWave(clip.samples, clip.sampleRate)
      const data = NSData.dataWithBytesLength(bytes, bytes.byteLength)
      const player = AVAudioPlayer.alloc().initWithDataError(data, null)
      if (!player) {
        throw new Error('AppKit could not decode the audio clip')
      }

      let delegate: ClipDelegate | undefined
      playback.release = (stop) => {
        if (delegate) {
          delegate.complete = undefined
        }
        try {
          player.delegate = null
        } finally {
          if (stop) {
            player.stop()
          }
        }
      }
      if (!player.prepareToPlay()) {
        throw new Error('AppKit could not prepare the audio clip')
      }

      Delegate ??= registerDelegate()
      delegate = Delegate.new()
      delegate.complete = (success, message) => {
        if (success) {
          playback.end()
        } else {
          playback.fail(new Error(message ?? 'AppKit could not finish the audio clip'))
        }
      }
      player.delegate = delegate
      if (!player.play()) {
        throw new Error('AppKit could not start the audio clip')
      }
    },
  })
}
