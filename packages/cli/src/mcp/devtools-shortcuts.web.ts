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
  let held = false
  let armed = false
  let cursor: string | undefined
  const root = document.documentElement
  const channel = registerChannel('xplat-devtools-shortcut', 1, {
    message() {},
    state(state) {
      live = state === 'live'
      if (!live) disarm()
    },
  })

  function updateCursor() {
    if (held || armed) {
      cursor ??= root.style.cursor
      root.style.cursor = 'crosshair'
    } else if (cursor !== undefined) {
      root.style.cursor = cursor
      cursor = undefined
    }
  }

  function releaseHeld() {
    held = false
    updateCursor()
  }

  function disarm() {
    armed = false
    releaseHeld()
  }

  function inspectModifiers(event: KeyboardEvent | MouseEvent) {
    return event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey
  }

  function keydown(event: KeyboardEvent) {
    if (!live || event.repeat || event.isComposing) return
    if (event.key === 'Escape' && (held || armed)) {
      event.preventDefault()
      event.stopImmediatePropagation()
      disarm()
      return
    }
    if (!inspectModifiers(event)) {
      releaseHeld()
      return
    }

    const tab = event.code === 'KeyL' ? 'actions' : event.code === 'KeyK' ? 'managed-dev' : null

    if (tab || event.code === 'KeyI') {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (tab) {
        disarm()
        channel.send('panels', { tab })
      } else {
        armed = !armed
        updateCursor()
      }
    } else if (event.key === 'Shift' || event.key === 'Alt') {
      held = true
      updateCursor()
    }
  }

  function keyup(event: KeyboardEvent) {
    if (!inspectModifiers(event)) releaseHeld()
  }

  function canPick(event: MouseEvent) {
    return event.button === 0 && (armed || (held && inspectModifiers(event)))
  }

  function pointerdown(event: PointerEvent) {
    if (!canPick(event)) return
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
    if (!canPick(event) || event.detail === 0) return
    const element = event.composedPath().find((target) => target instanceof Element)
    armed = false
    updateCursor()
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
  window.addEventListener('keyup', keyup, true)
  window.addEventListener('pointerdown', pointerdown, true)
  window.addEventListener('click', click, true)
  window.addEventListener('blur', releaseHeld)
  return () => {
    disarm()
    channel.dispose()
    window.removeEventListener('keydown', keydown, true)
    window.removeEventListener('keyup', keyup, true)
    window.removeEventListener('pointerdown', pointerdown, true)
    window.removeEventListener('click', click, true)
    window.removeEventListener('blur', releaseHeld)
  }
}
