/** @jsxImportSource @octane-xplat/jsx/dom */
import { Button } from '@octane-xplat/ui'
import '@octane-xplat/devtools/panel'
import { devtoolsWindowSize } from '../../../packages/devtools/src/desktop/window-size.ts'
import { useRef, useState } from 'octane'
import type { Scenario } from './hub.ts'
import './preview.css'

const scenarios: Record<Scenario, string> = {
  live: 'Connected',
  empty: 'Connected without targets',
  connecting: 'Connecting',
  closed: 'Disconnected',
}

export function Preview() @{
  const [scenario, setScenario] = useState<Scenario>('live')
  const [failActions, setFailActions] = useState(false)
  const frame = useRef<HTMLIFrameElement | null>(null)

  const send = (scenario: Scenario, failActions: boolean, reset = false) => {
    frame.current?.contentWindow?.postMessage(
      { type: 'devtools-preview', scenario, failActions, reset },
      window.location.origin,
    )
  }

  const reset = () => {
    send('live', false, true)
    setScenario('live')
    setFailActions(false)
  }

  <div className="dt-shell">
    <header className="dt-header preview-controls">
      <label className="preview-control">
        Simulated connection
        <select
          className="dt-select"
          value={scenario}
          onChange={(event) => {
            const value = event.currentTarget.value

            if (
              value === 'live' ||
              value === 'empty' ||
              value === 'connecting' ||
              value === 'closed'
            ) {
              setScenario(value)
              send(value, failActions)
            }
          }}
        >
          @for (const [value, label] of Object.entries(scenarios); key value) {
            <option {value}>{label}</option>
          }
        </select>
      </label>
      <label className="preview-control">
        <input
          type="checkbox"
          checked={failActions}
          onChange={(event) => {
            const checked = event.currentTarget.checked

            send(scenario, checked)
            setFailActions(checked)
          }}
        />
        Fail actions
      </label>
      <Button label="Reset scenario" icon="devtools-rotate-clockwise" onPress={reset} />
    </header>
    <main className="preview-panel">
      <iframe
        ref={frame}
        className="preview-frame"
        title="DevTools desktop viewport"
        src="./panel.html"
        width={devtoolsWindowSize.width}
        height={devtoolsWindowSize.height}
        onLoad={() => send(scenario, failActions)}
      />
    </main>
  </div>
}
