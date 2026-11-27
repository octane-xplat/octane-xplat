# FastLottie web prototype

This private workspace tests the upstream FastLottie renderer in an Octane web app. Give the player a size and the bytes of a Lottie JSON or Telegram `.tgs` file. The web app must run over HTTPS or localhost for content hashing.

```tsrx
import { FastLottie } from '@octane-xplat/fast-lottie'

export function Sticker({ bytes }: { bytes: Uint8Array }) @{
  <FastLottie source={bytes} style={{ width: 96, height: 96 }} loop />
}
```

Treat source bytes as immutable. The worker compiles supported 2D compositions and reports parse errors or unsupported operators through `onError`.

```tsrx
<FastLottie
  source={bytes}
  style={{ width: 96, height: 96 }}
  onError={({ message }) => console.error(message)}
/>
```

The worker and Wasm are pinned together. The current worker protocol lacks a scene-ready metadata reply, so the adapter reads timing and dimensions in the worker before requesting a frame. [Upstream pin and license](src/vendor/README.md)
