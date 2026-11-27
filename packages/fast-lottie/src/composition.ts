export interface Composition {
  width: number
  height: number
  start: number
  frames: number
  rate: number
}

export const maximumSourceBytes = 16 * 1024 * 1024

export async function readComposition(source: Uint8Array<ArrayBuffer>): Promise<Composition> {
  let bytes = source
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    let length = 0
    const limit = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        length += chunk.byteLength
        if (length > maximumSourceBytes) {
          throw new Error('Lottie JSON exceeds decode budget')
        }
        controller.enqueue(chunk)
      },
    })
    const decoded = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    bytes = new Uint8Array(await new Response(decoded.pipeThrough(limit)).arrayBuffer())
  }
  if (bytes.byteLength > maximumSourceBytes) {
    throw new Error('Lottie JSON exceeds decode budget')
  }
  const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  if (
    !data ||
    typeof data !== 'object' ||
    !('w' in data) ||
    !('h' in data) ||
    !('ip' in data) ||
    !('op' in data) ||
    !('fr' in data)
  ) {
    throw new Error('Lottie composition is missing dimensions or timing')
  }
  const { w, h, ip, op, fr } = data
  if (
    typeof w !== 'number' ||
    !Number.isFinite(w) ||
    w <= 0 ||
    typeof h !== 'number' ||
    !Number.isFinite(h) ||
    h <= 0 ||
    typeof ip !== 'number' ||
    !Number.isFinite(ip) ||
    typeof op !== 'number' ||
    !Number.isFinite(op) ||
    op <= ip ||
    typeof fr !== 'number' ||
    !Number.isFinite(fr) ||
    fr <= 0
  ) {
    throw new Error('Invalid Lottie composition dimensions or timing')
  }
  const frames = Math.ceil(op - ip)
  if (!Number.isSafeInteger(frames) || !Number.isFinite((frames / fr) * 1000)) {
    throw new Error('Invalid Lottie composition duration')
  }
  return { width: w, height: h, start: ip, frames: op - ip, rate: fr }
}
