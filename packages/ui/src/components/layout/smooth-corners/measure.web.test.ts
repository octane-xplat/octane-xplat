// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { observeCornerBox } from './measure.web'

it('batches reads before writes and cancels the pending read when its box detaches', () => {
  const attached = new Set<Element>()
  const callbacks: ResizeObserverCallback[] = []
  const frames = new Map<number, FrameRequestCallback>()
  const calls: string[] = []
  let frameId = 0

  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: ResizeObserverCallback) {
      callbacks.push(callback)
    }
    observe(element: Element) {
      attached.add(element)
    }
    unobserve(element: Element) {
      attached.delete(element)
    }
  })
  const request = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    frames.set(++frameId, callback)
    return frameId
  })
  const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    frames.delete(id)
  })

  const parent = document.createElement('div')
  const first = parent.appendChild(document.createElement('div'))
  const second = parent.appendChild(document.createElement('div'))
  document.body.appendChild(parent)

  const makeRead = (name: string) => () => {
    calls.push(`read ${name}`)
    return () => calls.push(`write ${name}`)
  }
  const stopFirst = observeCornerBox(first, makeRead('first'))
  const stopSecond = observeCornerBox(second, makeRead('second'))

  const resize = (...targets: Element[]) => {
    callbacks[0](targets.map((target) => ({ target }) as ResizeObserverEntry), {} as ResizeObserver)
  }

  try {
    expect(callbacks).toHaveLength(1)
    expect(attached).toEqual(new Set([first, second]))
    resize(first, second, first)
    expect(request).toHaveBeenCalledTimes(1)

    const [id, flush] = [...frames.entries()][0]
    frames.delete(id)
    flush(0)
    expect(calls).toEqual(['read first', 'read second', 'write first', 'write second'])

    resize(first)
    stopFirst?.()
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(frames.size).toBe(0)
    expect(attached).toEqual(new Set([second]))
  } finally {
    stopFirst?.()
    stopSecond?.()
    parent.remove()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
  expect(attached.size).toBe(0)
})
