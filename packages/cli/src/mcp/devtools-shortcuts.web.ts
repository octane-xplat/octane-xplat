/// <reference lib="dom" />
// Serialized by the Vite plugin. Keep all runtime dependencies inside the function.
export function installDevtoolsShortcuts(
  registerChannel: (
    id: string,
    version: number,
    handlers: { state: (state: string) => void; message: () => void },
  ) => { send: (to: 'panels', data: unknown) => boolean; dispose: () => void },
) {
  const host = location.hostname
  if (
    host !== 'localhost' &&
    !host.endsWith('.localhost') &&
    host !== '[::1]' &&
    !/^127(?:\.\d+){3}$/.test(host)
  )
    return
  let live = false
  let armed = false
  let cursor = ''
  const root = document.documentElement
  const channel = registerChannel('xplat-devtools-shortcut', 1, {
    message() {},
    state(state) {
      live = state === 'live'
      if (!live) disarm()
    },
  })

  function disarm() {
    if (armed) root.style.cursor = cursor
    armed = false
  }

  function keydown(event: KeyboardEvent) {
    if (!live || event.repeat || event.isComposing) return
    if (event.key === 'Escape' && armed) {
      event.preventDefault()
      event.stopImmediatePropagation()
      disarm()
      return
    }
    if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return
    const tab = event.code === 'KeyL' ? 'actions' : event.code === 'KeyK' ? 'managed-dev' : null

    if (tab) {
      event.preventDefault()
      event.stopImmediatePropagation()
      disarm()
      channel.send('panels', { tab })
    } else if (!armed && (event.key === 'Shift' || event.key === 'Alt')) {
      cursor = root.style.cursor
      root.style.cursor = 'crosshair'
      armed = true
    }
  }

  function pointerdown(event: PointerEvent) {
    if (!armed || event.button !== 0) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  function elementPath(element: Element) {
    const parts: string[] = []
    let node: Element | null = element

    while (node && parts.length < 10) {
      let position = 1
      for (
        let sibling = node.previousElementSibling;
        sibling;
        sibling = sibling.previousElementSibling
      ) {
        if (sibling.localName === node.localName) position++
      }
      parts.unshift(`${CSS.escape(node.localName)}:nth-of-type(${position})`)
      const tree = node.getRootNode()
      if (!node.parentElement && tree instanceof ShadowRoot) {
        parts.unshift('→')
        node = tree.host
      } else {
        node = node.parentElement
      }
    }

    return parts.join(' > ').slice(0, 1500)
  }

  function click(event: MouseEvent) {
    if (!armed || event.button !== 0 || event.detail === 0) return
    const element = event.composedPath().find((target) => target instanceof Element)
    disarm()
    if (!element) return
    event.preventDefault()
    event.stopImmediatePropagation()
    channel.send('panels', {
      tab: 'elements',
      element: {
        tag: element.localName.slice(0, 100),
        path: elementPath(element),
        id: element.id.slice(0, 200),
        classes: Array.from(element.classList)
          .slice(0, 12)
          .map((name) => name.slice(0, 100)),
      },
    })
  }

  window.addEventListener('keydown', keydown, true)
  window.addEventListener('pointerdown', pointerdown, true)
  window.addEventListener('click', click, true)
  window.addEventListener('blur', disarm)
  return () => {
    disarm()
    channel.dispose()
    window.removeEventListener('keydown', keydown, true)
    window.removeEventListener('pointerdown', pointerdown, true)
    window.removeEventListener('click', click, true)
    window.removeEventListener('blur', disarm)
  }
}
