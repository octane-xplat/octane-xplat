/** @jsxImportSource @octane-xplat/jsx/dom */
import { createIsolet } from '@alloc/isolet'
import { App } from '@octane-xplat/devtools/panel'
import { applyThemeClasses, IconButton } from '@octane-xplat/ui'
import { createRoot, useState } from 'octane'
import { installDevtoolsShortcuts } from '../../../packages/cli/src/mcp/devtools-shortcuts.web'
import floating from './floating.css?inline'
import { shadowStyles } from './floating-styles'
import plugins from 'virtual:octane-devtools-panels'
import { createPreviewHub, previewRecord } from './hub'
import { previewElement } from './tweaks'

function FloatingHeader(props: {
  onMove: (edge: 'left' | 'right') => void
  onClose: () => void
}) @{
  const [edge, setEdge] = useState<'left' | 'right'>('right')
  const destination = edge === 'right' ? 'left' : 'right'
  const moveLabel = `Move panel to ${destination} edge`

  <header class="floating-title">
    <strong>DevTools</strong>
    <div class="floating-controls">
      <IconButton
        className="floating-control"
        icon={destination === 'left' ? 'xplat-chevron-left' : 'xplat-chevron-right'}
        label={moveLabel}
        tooltip={moveLabel}
        size="sm"
        variant="ghost"
        onPress={() => {
          props.onMove(destination)
          setEdge(destination)
        }}
      />
      <IconButton
        className="floating-control floating-close"
        icon="xplat-close"
        label="Close panel"
        tooltip="Close panel"
        size="sm"
        variant="ghost"
        onPress={props.onClose}
      />
    </div>
  </header>
}

export function preloadFloatingDevtools() {
  const hub = createPreviewHub()
  const card = document.querySelector('#catalog-card')
  const socket = hub.socketFor('single')
  let previousFocus: HTMLElement | null = null

  const isolate = createIsolet({
    name: 'xplat-devtools-preview',
    css: [...shadowStyles, floating].join('\n').replace(/:root\b/g, ':host'),
    hostStyles: {
      position: 'fixed',
      display: 'none',
      inset: 'auto 16px 16px auto',
      width: 'min(420px, calc(100vw - 32px))',
      height: 'min(620px, calc(100vh - 32px))',
    },
    zIndex: '10000',
    mount(container) {
      const stopTheme = applyThemeClasses(container, 'floating-shell ns-root')
      const root = createRoot(container)

      function present() {
        if (!isolate.host || isolate.host.style.display !== 'none') {
          return
        }

        previousFocus =
          document.activeElement instanceof HTMLElement ? document.activeElement : null

        isolate.host.style.display = 'block'
        container.querySelector<HTMLElement>('.floating-close')?.focus()
      }

      function close() {
        if (isolate.host) {
          isolate.host.style.display = 'none'
        }

        previousFocus?.focus()
        previousFocus = null
      }

      root.render(
        <>
          <FloatingHeader
            onClose={close}
            onMove={(edge) => {
              const host = isolate.host

              if (host) {
                host.style.left = edge === 'left' ? '16px' : 'auto'
                host.style.right = edge === 'right' ? '16px' : 'auto'
              }
            }}
          />
          <App record={previewRecord} {plugins} {socket} onPresent={present} />
        </>,
      )

      return () => {
        root.unmount()
        stopTheme()
      }
    },
  })

  function inspect(event: Event) {
    if (event instanceof CustomEvent) {
      event.detail.styleIds.push(...previewElement.styleIds)
      event.detail.component = previewElement.component
    }
  }

  isolate.mount()
  card?.addEventListener('xplat-devtools-inspect', inspect)

  const stopShortcut = installDevtoolsShortcuts((_channel, _version, handlers) => {
    handlers.state('live')
    return { send: (_destination, data) => hub.present(data), dispose() {} }
  })

  return () => {
    stopShortcut?.()
    card?.removeEventListener('xplat-devtools-inspect', inspect)
    isolate.unmount()
  }
}
