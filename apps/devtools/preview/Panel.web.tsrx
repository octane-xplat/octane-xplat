/** @jsxImportSource @octane-xplat/jsx/dom */
import { App } from '@octane-xplat/devtools/panel'
import { useEffect, useLazyRef, useMemo, useState } from 'octane'
import plugins from 'virtual:octane-devtools-panels'
import { createPreviewHub, previewRecord } from './hub.ts'
import { defaultSettings, parsePreviewMessage } from './settings.ts'

export function Panel() @{
  const hub = useLazyRef(createPreviewHub)
  const [pinned, setPinned] = useState(false)
  const [{ scenario, revision }, setConnection] = useState({
    scenario: defaultSettings.scenario,
    revision: 0,
  })

  const socket = useMemo(() => hub.current.socketFor(scenario), [scenario, revision])

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) {
        return
      }

      const message = parsePreviewMessage(event.data)

      if (!message) {
        return
      }

      if (message.type !== 'settings') {
        hub.current.run(message.type)
        return
      }

      if (message.reset) {
        hub.current = createPreviewHub()
        setPinned(false)
      }

      hub.current.configure(message.settings)
      setConnection((current) => {
        const scenario = message.settings.scenario
        const revision = current.revision + Number(!!message.reset)

        return current.scenario === scenario && current.revision === revision
          ? current
          : { scenario, revision }
      })
    }

    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [])

  <div key={revision} className="dt-shell" data-preview-pinned={String(pinned)}>
    <App
      record={previewRecord}
      {socket}
      {plugins}
      projectBar={{ path: previewRecord.appRoot, onKeepOnTop: setPinned }}
    />
  </div>
}
