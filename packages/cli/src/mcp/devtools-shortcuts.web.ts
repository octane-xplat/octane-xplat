/// <reference lib="dom" />
// Serialized by the Vite plugin. Keep all runtime dependencies inside the function.
export function installDevtoolsShortcuts(
  registerChannel: (
    id: string,
    version: number,
    handlers: { state: (state: string) => void; message: () => void },
  ) => { send: (to: 'panels', data: unknown) => boolean; dispose: () => void },
  presentManagedDev?: () => void,
) {
  const host = location.hostname

  if (
    host !== 'localhost' &&
    !host.endsWith('.localhost') &&
    host !== '[::1]' &&
    !/^127(?:\.\d+){3}$/.test(host)
  ) {
    return
  }

  let live = false
  let held = false
  let armed = false
  let cursor: string | undefined
  let pointer: { x: number; y: number } | undefined
  let outline: HTMLDivElement | undefined
  const root = document.documentElement
  const channel = registerChannel('xplat-devtools-shortcut', 1, {
    message() {},
    state(state) {
      live = state === 'live'
      if (!live) {
        disarm()
      }
    },
  })

  function updatePicker() {
    if (held || armed) {
      cursor ??= root.style.cursor
      root.style.cursor = 'crosshair'
    } else if (cursor !== undefined) {
      root.style.cursor = cursor
      cursor = undefined
    }

    paintOutline()
  }

  function paintOutline() {
    if (!(held || armed) || !pointer) {
      outline?.remove()
      outline = undefined
      return
    }

    const { x, y } = pointer
    let target = document.elementFromPoint(x, y)

    // Match the innermost element that a click exposes through its composed path.
    while (target?.shadowRoot) {
      const inner = target.shadowRoot.elementFromPoint(x, y)

      if (!inner || inner === target) {
        break
      }

      target = inner
    }

    const box = target?.getBoundingClientRect()

    if (!box || box.width === 0 || box.height === 0) {
      if (outline) {
        outline.style.display = 'none'
      }

      return
    }

    if (!outline) {
      outline = document.createElement('div')
      outline.setAttribute('data-xplat-inspect-outline', '')
      outline.setAttribute('aria-hidden', 'true')
      outline.style.cssText =
        'all:initial;position:fixed;pointer-events:none;z-index:2147483647;' +
        'outline:2px solid #4477ff;outline-offset:1px;'

      root.appendChild(outline)
    }

    outline.style.display = 'block'
    outline.style.left = `${box.left}px`
    outline.style.top = `${box.top}px`
    outline.style.width = `${box.width}px`
    outline.style.height = `${box.height}px`
  }

  function trackPointer(event: PointerEvent) {
    pointer = { x: event.clientX, y: event.clientY }
    if (held || armed) {
      paintOutline()
    }
  }

  function pointerout(event: PointerEvent) {
    if (event.relatedTarget !== null) {
      return
    }

    pointer = undefined
    paintOutline()
  }

  function blur() {
    pointer = undefined
    releaseHeld()
  }

  function releaseHeld() {
    held = false
    updatePicker()
  }

  function disarm() {
    armed = false
    releaseHeld()
  }

  function inspectModifiers(event: KeyboardEvent | MouseEvent) {
    return event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey
  }

  function keydown(event: KeyboardEvent) {
    if (!live || event.repeat || event.isComposing) {
      return
    }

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
        if (tab === 'managed-dev' && presentManagedDev) {
          presentManagedDev()
        } else {
          channel.send('panels', { tab })
        }
      } else {
        armed = !armed
        updatePicker()
      }
    } else if (event.key === 'Shift' || event.key === 'Alt') {
      held = true
      updatePicker()
    }
  }

  function keyup(event: KeyboardEvent) {
    if (!inspectModifiers(event)) {
      releaseHeld()
    }
  }

  function canPick(event: MouseEvent) {
    return event.button === 0 && (armed || (held && inspectModifiers(event)))
  }

  function pointerdown(event: PointerEvent) {
    if (!canPick(event)) {
      return
    }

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
        if (sibling.localName === node.localName) {
          position++
        }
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
    if (!canPick(event) || event.detail === 0) {
      return
    }

    const element = event.composedPath().find((target) => target instanceof Element)

    armed = false
    updatePicker()
    if (!element) {
      return
    }

    event.preventDefault()
    event.stopImmediatePropagation()

    const style: { styleIds: string[]; component?: string } = { styleIds: [] }

    element.dispatchEvent(
      new CustomEvent('xplat-devtools-inspect', { bubbles: true, composed: true, detail: style }),
    )

    channel.send('panels', {
      tab: 'elements',
      element: {
        ...style,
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
  window.addEventListener('pointermove', trackPointer, true)
  window.addEventListener('pointerout', pointerout, true)
  window.addEventListener('scroll', paintOutline, { capture: true, passive: true })
  window.addEventListener('resize', paintOutline)
  window.addEventListener('pointerdown', pointerdown, true)
  window.addEventListener('click', click, true)
  window.addEventListener('blur', blur)
  return () => {
    disarm()
    channel.dispose()
    window.removeEventListener('keydown', keydown, true)
    window.removeEventListener('keyup', keyup, true)
    window.removeEventListener('pointermove', trackPointer, true)
    window.removeEventListener('pointerout', pointerout, true)
    window.removeEventListener('scroll', paintOutline, true)
    window.removeEventListener('resize', paintOutline)
    window.removeEventListener('pointerdown', pointerdown, true)
    window.removeEventListener('click', click, true)
    window.removeEventListener('blur', blur)
  }
}
