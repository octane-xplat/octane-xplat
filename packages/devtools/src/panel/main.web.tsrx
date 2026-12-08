/** @jsxImportSource @octane-xplat/jsx/dom */
// Web entry for the devtools panel — a thin picker over the shared App: fetch
// /devtools/servers from the hosting dev server, keep the selected record,
// and let App own the connection. Served under /devtools/app/ by `xplat dev`.
import { createRoot, useEffect, useState } from 'octane'
import { applyThemeClasses, IconButton } from '@octane-xplat/ui'
import { ProjectBar } from './ProjectBar.tsrx'
import { App } from './App.tsrx'
import { FloatingHeader } from './FloatingHeader.web.tsrx'
import './floating-header.css'
import type { ListedDevtoolsServer } from '../record.ts'
import plugins from 'virtual:octane-devtools-panels'

declare const __XPLAT_DEVTOOLS_PROJECT__: string | null
declare const __XPLAT_DEVTOOLS_INLINE__: boolean

function EmbeddedHeader() {
  const parentOrigin = document.referrer && new URL(document.referrer).origin

  function close() {
    if (parentOrigin) {
      window.parent.postMessage('xplat-devtools:close', parentOrigin)
    }
  }

  useEffect(() => {
    document.querySelector<HTMLElement>('.floating-close')?.focus()

    function reopen(event: KeyboardEvent) {
      if (
        parentOrigin &&
        event.code === 'KeyK' &&
        event.altKey &&
        event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.repeat &&
        !event.isComposing
      ) {
        event.preventDefault()
        event.stopImmediatePropagation()
        window.parent.postMessage('xplat-devtools:managed-dev', parentOrigin)
      }
    }

    window.addEventListener('keydown', reopen, true)
    return () => window.removeEventListener('keydown', reopen, true)
  }, [])

  return (
    <FloatingHeader
      initialEdge={location.hash === '#left' ? 'left' : 'right'}
      onClose={close}
      onMove={(edge) => {
        if (parentOrigin) {
          window.parent.postMessage('xplat-devtools:move-' + edge, parentOrigin)
        }
      }}
    />
  )
}

async function fetchServers(): Promise<ListedDevtoolsServer[]> {
  try {
    if (__XPLAT_DEVTOOLS_INLINE__) {
      const response = await fetch('./record')

      return response.ok ? [await response.json()] : []
    }

    const body = (await (await fetch('/devtools/servers')).json()) as {
      servers?: ListedDevtoolsServer[]
    }

    const servers = Array.isArray(body.servers) ? body.servers : []

    return __XPLAT_DEVTOOLS_PROJECT__
      ? servers.filter((server) => server.appRoot === __XPLAT_DEVTOOLS_PROJECT__)
      : servers
  } catch {
    return []
  }
}

function Picker() {
  const [servers, setServers] = useState<ListedDevtoolsServer[]>([])
  const [record, setRecord] = useState<ListedDevtoolsServer | null>(null)

  const refresh = async () => {
    const next = await fetchServers()

    setServers(next)
    setRecord((current) => {
      return next.find((server) => server.key === current?.key) ?? current ?? next[0] ?? null
    })
  }

  useEffect(() => {
    void refresh()
  }, [])

  return (
    <div className={__XPLAT_DEVTOOLS_INLINE__ ? 'dt-shell dt-inline-shell' : 'dt-shell'}>
      @if (__XPLAT_DEVTOOLS_INLINE__) {
        <EmbeddedHeader />
      }
      {!__XPLAT_DEVTOOLS_PROJECT__ && (
        <header className="dt-header">
          <span className="dt-brand">devtools</span>
          <select
            className="dt-select"
            aria-label="Dev server"
            value={record?.key ?? ''}
            onChange={(event) => {
              const key = (event.target as HTMLSelectElement).value

              setRecord(servers.find((server) => server.key === key) ?? null)
            }}
          >
            {servers.length ? (
              servers.map((server) => (
                <option key={server.key} value={server.key}>
                  {server.appRoot}
                </option>
              ))
            ) : (
              <option value="">No xplat dev servers found</option>
            )}
          </select>
          <IconButton
            icon="devtools-refresh"
            label="Refresh dev servers"
            tooltip="Refresh dev servers"
            onPress={() => void refresh()}
          />
        </header>
      )}
      {!record && __XPLAT_DEVTOOLS_PROJECT__ && <ProjectBar path={__XPLAT_DEVTOOLS_PROJECT__} />}
      {record ? (
        <App
          key={record.key}
          record={record}
          plugins={plugins}
          initialTab={__XPLAT_DEVTOOLS_INLINE__ ? 'managed-dev' : undefined}
          onReconnect={refresh}
          projectBar={__XPLAT_DEVTOOLS_PROJECT__ ? { path: __XPLAT_DEVTOOLS_PROJECT__ } : undefined}
        />
      ) : (
        <div className="dt-empty">
          {__XPLAT_DEVTOOLS_PROJECT__
            ? 'Waiting for this project’s dev server. Run xplat dev, then refresh.'
            : 'Pick a dev server above to connect.'}
        </div>
      )}
    </div>
  )
}

applyThemeClasses(document.documentElement)
createRoot(document.getElementById('root')!).render(<Picker />)
