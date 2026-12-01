// Web click-to-pick: the panel toggles Pick, the user clicks an element, and
// the mounted style site(s) on the nearest tagged ancestor are reported to the
// server. Bamboo sites tag via `tw_<hash>` marker classes (registered by
// __twCss); inline sites tag via the `--tw-site` custom property set by the
// tagged useTweakStyles hook.
import { client } from './client'
import type { SelectedElement } from '@octane-xplat/devtools/panel'

// marker class → style-site id, for bamboo sites (dev.web.ts registers).
export const markerSiteIds = new Map<string, string>()
export const pendingMarkers = new Set<string>()
// inline --tw-site value → style-site id (dev.web.ts registers).
export const inlineSiteIds = new Map<string, string>()

const OVERLAY_ID = 'octane-tweaks-pick-overlay'
let active = false
let overlay: HTMLElement | null = null
let prevCursor = ''

function ensureOverlay(): HTMLElement {
  if (!overlay) {
    overlay = document.createElement('div')
    overlay.id = OVERLAY_ID
    overlay.style.cssText =
      'position:fixed;pointer-events:none;z-index:2147483647;' +
      'outline:2px solid #4477ff;outline-offset:1px;display:none;'

    document.documentElement.appendChild(overlay)
  }

  return overlay
}

function siteIdsOn(el: Element, includePending: boolean): string[] {
  const ids: string[] = []

  for (const cls of el.classList) {
    if (!includePending && pendingMarkers.has(cls)) {
      continue
    }
    const id = markerSiteIds.get(cls)

    if (id && !ids.includes(id)) {
      ids.push(id)
    }
  }

  const tag = (el as HTMLElement).style?.getPropertyValue('--tw-site')

  if (tag) {
    const id = inlineSiteIds.get(tag)

    if (id && !ids.includes(id)) {
      ids.push(id)
    }
  }

  return ids
}

function hitTest(target: EventTarget | null): { el: Element | null; ids: string[] } {
  let el = target instanceof Element ? target : null

  while (el) {
    const ids = siteIdsOn(el, el === target)

    if (ids.length) {
      return { el, ids }
    }

    el = el.parentElement
  }

  return { el: null, ids: [] }
}

function outline(el: Element | null) {
  const o = ensureOverlay()

  if (!el) {
    o.style.display = 'none'
    return
  }

  const r = el.getBoundingClientRect()

  o.style.display = 'block'
  o.style.left = `${r.left}px`
  o.style.top = `${r.top}px`
  o.style.width = `${r.width}px`
  o.style.height = `${r.height}px`
}

function onMove(event: PointerEvent) {
  const element = event.composedPath()[0]

  outline(element instanceof Element ? element : null)
}

function onDown(event: PointerEvent) {
  event.preventDefault()
  event.stopPropagation()
}

function styleSelection(element: Element) {
  const hit = hitTest(element)
  const styleIds = hit.ids.slice(0, 16)
  const component =
    hit.el === element
      ? styleIds.map((id) => /#style:([^/]+)\//.exec(id)?.[1]).find(Boolean)
      : undefined

  return { styleIds, component }
}

// The app shortcut and the Styles picker resolve the same tagged style sites.
window.addEventListener('xplat-devtools-inspect', (event) => {
  const element = event.composedPath()[0]

  if (event instanceof CustomEvent && element instanceof Element && event.detail) {
    Object.assign(event.detail, styleSelection(element))
  }
})

function describe(element: Element): SelectedElement {
  const path: string[] = []

  for (let node: Element | null = element; node;) {
    let index = 1

    for (
      let sibling = node.previousElementSibling;
      sibling;
      sibling = sibling.previousElementSibling
    ) {
      if (sibling.localName === node.localName) {
        index++
      }
    }

    path.unshift(`${CSS.escape(node.localName)}:nth-of-type(${index})`)

    const tree = node.getRootNode()

    if (!node.parentElement && tree instanceof ShadowRoot) {
      path.unshift('→')
      node = tree.host
    } else {
      node = node.parentElement
    }
  }

  return {
    ...styleSelection(element),
    tag: element.localName.slice(0, 100),
    id: element.id.slice(0, 200),
    classes: Array.from(element.classList)
      .slice(0, 12)
      .map((name) => name.slice(0, 100)),
    path: path.join(' > ').slice(0, 1500),
  }
}

function onClick(event: MouseEvent) {
  const element = event.composedPath().find((target) => target instanceof Element)

  if (!element) {
    return
  }

  event.preventDefault()
  event.stopImmediatePropagation()

  const selected = describe(element)

  client.sendPicked(selected.styleIds, selected)
  teardown()
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    client.sendPicked([])
    teardown()
  }
}

function activate() {
  if (active) {
    return
  }

  active = true
  prevCursor = document.documentElement.style.cursor
  document.documentElement.style.cursor = 'crosshair'
  window.addEventListener('pointermove', onMove, true)
  window.addEventListener('pointerdown', onDown, true)
  window.addEventListener('click', onClick, true)
  window.addEventListener('keydown', onKey, true)
}

function teardown() {
  if (!active) {
    return
  }

  active = false
  window.removeEventListener('pointermove', onMove, true)
  window.removeEventListener('pointerdown', onDown, true)
  window.removeEventListener('click', onClick, true)
  window.removeEventListener('keydown', onKey, true)
  document.documentElement.style.cursor = prevCursor
  overlay?.remove()
  overlay = null
}

client.onPick((on) => (on ? activate() : teardown()))
