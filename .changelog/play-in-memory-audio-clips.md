### Play audio clips from memory on web and macOS

Use `createAudioClipPlayer` to play WAV or MP3 bytes or decoded audio samples from your app. Wait for a clip to finish or stop it when the user cancels.

```ts
import { createAudioClipPlayer } from '@octane-xplat/audio'

const player = createAudioClipPlayer()

// Call from the play button handler with the clip your app received.
async function playClip(bytes: Uint8Array) {
  await player.unlock()
  return player.play({ kind: 'encoded', bytes })
}
```

See [in-memory audio playback](https://octane-xplat.goddardai.org/package-audio#play-audio-generated-by-your-app).
