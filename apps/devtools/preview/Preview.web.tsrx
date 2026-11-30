/** @jsxImportSource @octane-xplat/jsx/dom */
import { Button } from '@octane-xplat/ui'
import '@octane-xplat/devtools/panel'
import { devtoolsWindowSize } from '../../../packages/devtools/src/desktop/window-size.ts'
import { useRef, useState } from 'octane'
import {
  defaultSettings,
  logRates,
  scenarioHasTargets,
  scenarios,
  type PreviewMessage,
  type PreviewSettings,
} from './settings.ts'

import './preview.css'

const viewports = [
  { id: 'desktop', ...devtoolsWindowSize },
  { id: 'compact', width: 320, height: 480 },
  { id: 'wide', width: 760, height: 720 },
]

export function Preview() @{
  const [settings, setSettings] = useState(defaultSettings)
  const [viewport, setViewport] = useState(viewports[0])
  const frame = useRef<HTMLIFrameElement | null>(null)

  const send = (message: PreviewMessage) => {
    frame.current?.contentWindow?.postMessage(message, window.location.origin)
  }

  const change = (patch: Partial<PreviewSettings>) => {
    const next = { ...settings, ...patch }

    setSettings(next)
    send({ type: 'settings', settings: next })
  }

  const reset = () => {
    setSettings(defaultSettings)
    setViewport(viewports[0])
    send({ type: 'settings', settings: defaultSettings, reset: true })
  }

  const hasTargets = scenarioHasTargets(settings.scenario)

  <div className="dt-shell">
    <header className="dt-header preview-controls">
      <label className="preview-control">
        Simulated connection
        <select
          className="dt-select"
          value={settings.scenario}
          onChange={(event) => {
            const scenario = scenarios.find(({ value }) => value === event.currentTarget.value)

            if (scenario) {
              change({ scenario: scenario.value })
            }
          }}
        >
          @for (const { value, label } of scenarios; key value) {
            <option {value}>{label}</option>
          }
        </select>
      </label>
      <label className="preview-control">
        Viewport
        <select
          className="dt-select"
          value={viewport.id}
          onChange={(event) => {
            const next = viewports.find(({ id }) => id === event.currentTarget.value)

            if (next) {
              setViewport(next)
            }
          }}
        >
          @for (const { id, width, height } of viewports; key id) {
            <option value={id}>{`${width} × ${height}`}</option>
          }
        </select>
      </label>
      <label className="preview-control">
        Log stream
        <select
          className="dt-select"
          value={String(settings.logsPerSecond)}
          onChange={(event) => {
            const rate = logRates.find(({ value }) => String(value) === event.currentTarget.value)

            if (rate) {
              change({ logsPerSecond: rate.value })
            }
          }}
        >
          @for (const { value, label } of logRates; key value) {
            <option value={String(value)}>{label}</option>
          }
        </select>
      </label>
      <label className="preview-control">
        <input
          type="checkbox"
          checked={settings.slowActions}
          onChange={(event) => change({ slowActions: event.currentTarget.checked })}
        />
        Delay actions (5 s)
      </label>
      <label className="preview-control">
        <input
          type="checkbox"
          checked={settings.failActions}
          onChange={(event) => change({ failActions: event.currentTarget.checked })}
        />
        Fail actions
      </label>
      <Button
        label="Add 1,000 log rows"
        size="sm"
        isDisabled={!hasTargets}
        onPress={() => send({ type: 'burst' })}
      />
      <Button
        label="Inspect sample element"
        size="sm"
        isDisabled={!hasTargets}
        onPress={() => send({ type: 'inspect' })}
      />
      <Button
        label="Drop connection"
        size="sm"
        isDisabled={!hasTargets}
        onPress={() => send({ type: 'drop' })}
      />
      <Button label="Reset scenario" size="sm" icon="devtools-rotate-clockwise" onPress={reset} />
    </header>
    <main className="preview-panel">
      <iframe
        ref={frame}
        className="preview-frame"
        aria-label="DevTools desktop viewport"
        src="./panel.html"
        width={viewport.width}
        height={viewport.height}
        onLoad={() => send({ type: 'settings', settings })}
      />
    </main>
  </div>
}
