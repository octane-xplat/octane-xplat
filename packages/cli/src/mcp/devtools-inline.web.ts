/// <reference lib="dom" />

// Serialized into the serve-only Vite shortcut module.
export function createInlineDevtools(requestPath: string, hubOrigin: string, token: string) {
  let frame: HTMLIFrameElement | undefined
  let request: AbortController | undefined
  let previousFocus: HTMLElement | null = null
  let edge = 'right'

  function close() {
    request?.abort()
    request = undefined
    frame?.remove()
    frame = undefined
    previousFocus?.focus()
    previousFocus = null
  }

  function place() {
    if (frame) {
      frame.style.left = edge === 'left' ? '16px' : 'auto'
      frame.style.right = edge === 'right' ? '16px' : 'auto'
    }
  }

  function message(event: MessageEvent) {
    if (!frame || event.origin !== hubOrigin || event.source !== frame.contentWindow) {
      return
    }
    switch (event.data) {
      case 'xplat-devtools:managed-dev':
        void present()
        break
      case 'xplat-devtools:close':
        close()
        break
      case 'xplat-devtools:move-left':
      case 'xplat-devtools:move-right':
        edge = event.data === 'xplat-devtools:move-left' ? 'left' : 'right'
        place()
        break
    }
  }

  function keydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && (frame || request)) {
      event.preventDefault()
      event.stopImmediatePropagation()
      close()
    }
  }

  async function present() {
    if (request) {
      return
    }

    close()
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const pending = new AbortController()

    request = pending
    try {
      const response = await fetch(requestPath, {
        method: 'POST',
        headers: { 'x-xplat-dev-token': token },
        signal: pending.signal,
      })
      if (!response.ok) {
        throw new Error('The project hub could not open the panel')
      }
      const { url } = await response.json()
      const panel = new URL(url)

      if (
        panel.origin !== hubOrigin ||
        !/^\/devtools\/inline\/[a-f0-9]{32}\/$/.test(panel.pathname)
      ) {
        throw new Error('Invalid inline DevTools URL')
      }
      if (pending.signal.aborted) {
        return
      }

      // The frame keeps DevTools styles and panel credentials on the hub origin.
      frame = document.createElement('iframe')
      frame.title = 'Xplat DevTools'
      frame.referrerPolicy = 'origin'
      frame.style.cssText =
        'all:initial;position:fixed;display:block;bottom:16px;' +
        'width:min(420px,calc(100vw - 32px));height:min(620px,calc(100vh - 32px));' +
        'border:0;border-radius:8px;z-index:2147483646;'
      frame.src = panel.href + (edge === 'left' ? '#left' : '')
      place()
      document.body.append(frame)
    } catch (error) {
      if (!pending.signal.aborted) {
        console.error('Could not open inline Xplat DevTools.', error)
      }
    } finally {
      if (request === pending) {
        request = undefined
      }
    }
  }

  window.addEventListener('message', message)
  window.addEventListener('keydown', keydown, true)

  return {
    present,
    dispose() {
      close()
      window.removeEventListener('message', message)
      window.removeEventListener('keydown', keydown, true)
    },
  }
}
