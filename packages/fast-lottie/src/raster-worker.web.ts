import './vendor/fastlottie_worker_v5.js'
import { readComposition } from './composition'

// The upstream worker owns numeric opcodes. Read timing through our named
// message until scene registration can return metadata directly.
const upstream = self.onmessage
self.onmessage = (event: MessageEvent) => {
  const data = event.data
  if (data[0] !== 'metadata') {
    upstream?.call(self, event)
    return
  }
  const [, id, source] = data
  void readComposition(source).then(
    (composition) => self.postMessage(['metadata', id, composition]),
    (error: unknown) => self.postMessage([1, id, String(error)]),
  )
}
