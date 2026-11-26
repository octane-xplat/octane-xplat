/** @jsxImportSource @octane-xplat/jsx/dom */
import { App, ProjectBar } from '@octane-xplat/devtools/panel'
import { useEffect, useMemo, useState } from 'octane'
import plugins from 'virtual:octane-devtools-panels'
import { createPreviewHub, previewRecord, type Scenario } from './hub.ts'

export function Panel() @{
  const [scenario, setScenario] = useState<Scenario>('live')
  const [hub, setHub] = useState(createPreviewHub)
  const socket = useMemo(() => hub.socketFor(scenario), [hub, scenario])

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) {
        return
      }

      const { data } = event

      if (data?.type !== 'devtools-preview' || typeof data.failActions !== 'boolean') {
        return
      }

      const scenario: unknown = data.scenario

      if (
        scenario !== 'live' &&
        scenario !== 'empty' &&
        scenario !== 'connecting' &&
        scenario !== 'closed'
      ) {
        return
      }

      if (data.reset === true) {
        setHub(createPreviewHub())
      } else {
        hub.setActionFailure(data.failActions)
      }

      setScenario(scenario)
    }

    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [hub])

  <div className="dt-shell">
    <ProjectBar path={previewRecord.appRoot} />
    <App record={previewRecord} {socket} {plugins} />
  </div>
}
