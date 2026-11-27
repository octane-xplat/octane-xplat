import { maximumSourceBytes, type Composition } from './composition'

interface Scene {
  key: string
  source: Uint8Array<ArrayBuffer>
  metadata: Promise<Composition>
  users: number
}

type Reply =
  | [-2, number, boolean]
  | [-3, string]
  | [0, number, string, Uint8Array]
  | [1, number, string]
  | [3, number, string]
  | ['metadata', number, Composition]

const protocol = 5
const scenes = new Map<string, Scene>()
const pending = new Map<
  number,
  { resolve: (reply: Reply) => void; reject: (error: Error) => void }
>()
const frames = new Map<string, Promise<ImageData>>()
const images = new Map<string, ImageData>()
const maximumImageBytes = 16 * 1024 * 1024
let imageBytes = 0
let sequence = 0
let worker: Worker | undefined
let ready: Promise<void> | undefined
let stop: ((error: Error) => void) | undefined

function start() {
  if (worker && ready) {
    return { worker, ready }
  }
  const instance = new Worker(new URL('./raster-worker.web.ts', import.meta.url), {
    type: 'module',
  })
  worker = instance
  ready = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => fail(new Error('FastLottie worker startup timed out')), 10000)
    function fail(error: Error) {
      if (worker !== instance) {
        return
      }
      clearTimeout(timer)
      reject(error)
      for (const job of pending.values()) {
        job.reject(error)
      }
      pending.clear()
      instance.terminate()
      worker = undefined
      ready = undefined
      stop = undefined
    }
    stop = fail
    instance.onerror = (event) => fail(new Error(event.message || 'FastLottie worker failed'))
    instance.onmessageerror = () => fail(new Error('FastLottie worker reply could not be decoded'))
    instance.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data[0] === -2) {
        clearTimeout(timer)
        if (data[1] !== protocol) {
          fail(new Error('Incompatible FastLottie worker version'))
          return
        }
        instance.postMessage([0, null, 32 * 1024 * 1024, false])
        resolve()
        return
      }
      if (data[0] === -3) {
        fail(new Error(data[1]))
        return
      }
      const job = pending.get(data[1])
      pending.delete(data[1])
      if (data[0] === 1) {
        job?.reject(new Error(data[2]))
      } else {
        job?.resolve(data)
      }
    }
    const wasm = new URL('./vendor/fastlottie_simd_v2.wasm', import.meta.url)
    try {
      instance.postMessage([-1, protocol, wasm.href])
    } catch (error) {
      fail(new Error('Could not initialize FastLottie worker', { cause: error }))
    }
  })
  return { worker: instance, ready }
}

async function exchange(message: (id: number) => unknown) {
  const host = start()
  await host.ready
  if (worker !== host.worker) {
    throw new Error('FastLottie worker closed')
  }
  const id = ++sequence
  return new Promise<Reply>((resolve, reject) => {
    const timer = setTimeout(() => stop?.(new Error('FastLottie worker reply timed out')), 10000)
    const job = {
      resolve(reply: Reply) {
        clearTimeout(timer)
        resolve(reply)
      },
      reject(error: Error) {
        clearTimeout(timer)
        reject(error)
      },
    }
    pending.set(id, job)
    try {
      host.worker.postMessage(message(id))
    } catch (error) {
      pending.delete(id)
      job.reject(new Error('Could not send FastLottie worker request', { cause: error }))
    }
  })
}

export async function acquireScene(input: Uint8Array) {
  if (input.byteLength > maximumSourceBytes) {
    throw new Error('Lottie source exceeds decode budget')
  }
  const source = new Uint8Array(input)
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', source))
  const key = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
  let scene = scenes.get(key)
  if (!scene) {
    const metadata = exchange((id) => ['metadata', id, source]).then((reply) => {
      if (reply[0] !== 'metadata') {
        throw new Error('Invalid FastLottie metadata reply')
      }
      return reply[2]
    })
    scene = { key, source, metadata, users: 0 }
    scenes.set(key, scene)
  }
  scene.users++
  return scene
}

export function releaseScene(scene: Scene) {
  if (--scene.users > 0) {
    return
  }
  scenes.delete(scene.key)
  if (scenes.size === 0) {
    images.clear()
    imageBytes = 0
    stop?.(new Error('FastLottie worker has no active scenes'))
  }
}

function frameImage(bgra: Uint8Array, width: number, height: number) {
  const image = new ImageData(width, height)
  const rgba = image.data
  for (let index = 0; index < bgra.length; index += 4) {
    const alpha = bgra[index + 3]
    if (!alpha) {
      continue
    }
    const unpremultiply = 255 / alpha
    rgba[index] = bgra[index + 2] * unpremultiply
    rgba[index + 1] = bgra[index + 1] * unpremultiply
    rgba[index + 2] = bgra[index] * unpremultiply
    rgba[index + 3] = alpha
  }
  return image
}

function rememberImage(key: string, image: ImageData) {
  const length = image.data.byteLength
  for (const [oldKey, oldImage] of images) {
    if (imageBytes + length <= maximumImageBytes) {
      break
    }
    images.delete(oldKey)
    imageBytes -= oldImage.data.byteLength
  }
  images.set(key, image)
  imageBytes += length
}

export function renderFrame(
  scene: Scene,
  composition: Composition,
  frame: number,
  width: number,
  height: number,
) {
  const entry = `${scene.key}/${width}x${height}`
  const key = `${entry}/${frame}`
  const cached = images.get(key)
  if (cached) {
    images.delete(key)
    images.set(key, cached)
    return Promise.resolve(cached)
  }
  const existing = frames.get(key)
  if (existing) {
    return existing
  }
  const task = (async () => {
    const request = (id: number) => [
      2,
      id,
      entry,
      scene.key,
      composition.start + frame,
      frame,
      width,
      height,
      Math.ceil(composition.frames),
      false,
    ]
    let reply = await exchange(request)
    if (reply[0] === 3) {
      // The worker evicts scenes independently of its compressed frames.
      worker?.postMessage([1, scene.key, scene.source, true])
      reply = await exchange(request)
    }
    if (reply[0] !== 0 || reply[3].byteLength !== width * height * 4) {
      throw new Error('Invalid FastLottie frame reply')
    }
    const image = frameImage(reply[3], width, height)
    if (scenes.has(scene.key)) {
      rememberImage(key, image)
    }
    return image
  })().finally(() => frames.delete(key))
  frames.set(key, task)
  return task
}
