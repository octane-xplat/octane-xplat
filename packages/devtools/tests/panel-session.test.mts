import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DevtoolsConnection, SessionSnapshot } from '../src/client.ts'
import { scopePanelConnection, selectPanelSession } from '../src/panel/session.ts'

function session(sessionId: string, targetId: string): SessionSnapshot {
  return {
    sessionId,
    targetId,
    appInstanceId: sessionId,
    platform: 'web',
    registryRevision: 0,
    state: 'ready',
    ownership: '',
    origin: '',
    readiness: '',
    connectedAt: '',
    disconnectedAt: '',
    channels: [],
  }
}

const web = session('web', 'frontend')
const other = session('other', 'other-target')

test('the first ready session is the default and a lost selection never switches apps', () => {
  assert.equal(selectPanelSession([web], null), web)
  assert.equal(selectPanelSession([web, other], null), web)
  assert.equal(selectPanelSession([{ ...web, state: 'starting' }, other], null), other)
  assert.equal(selectPanelSession([web, other], other.sessionId), other)
  assert.equal(selectPanelSession([web], other.sessionId), undefined)
  assert.equal(
    selectPanelSession([web, { ...other, state: 'disconnected' }], other.sessionId),
    undefined,
  )
})

test('panel plugin traffic stays within the selected session and backend target', () => {
  const calls: string[] = []
  const backends = [
    { channel: 'tweaks', targetId: web.targetId },
    { channel: 'tweaks', targetId: other.targetId },
  ]
  const conn: DevtoolsConnection = {
    state: 'live',
    panel: 'panel',
    sessions: () => [web, other],
    backends: () => backends,
    sendToApp: (_, id) => (calls.push(id), true),
    sendToBackend: (_, id) => (calls.push(id), true),
    subscribe(listener) {
      listener({ channel: 'example', from: 'app', session: other.sessionId, data: 'ignore' })
      listener({ channel: 'example', from: 'app', session: web.sessionId, data: 'app' })
      listener({ channel: 'tweaks', from: 'backend', targetId: other.targetId, data: 'ignore' })
      listener({ channel: 'tweaks', from: 'backend', targetId: web.targetId, data: 'backend' })
      return () => {}
    },
    onSessions: () => () => {},
    onBackends: () => () => {},
    onError: () => () => {},
    onState: () => () => {},
    close() {},
  }

  const scoped = scopePanelConnection(conn, web.sessionId, web.targetId)
  assert.deepEqual(scoped.sessions(), [web])
  assert.deepEqual(scoped.backends(), [backends[0]])
  assert.equal(scoped.sendToApp('example', other.sessionId, {}), false)
  assert.equal(scoped.sendToApp('example', '*', {}), true)
  assert.equal(scoped.sendToBackend('tweaks', other.targetId, {}), false)
  assert.equal(scoped.sendToBackend('tweaks', web.targetId, {}), true)
  assert.deepEqual(calls, [web.sessionId, web.targetId])

  const received: unknown[] = []
  scoped.subscribe(({ data }) => received.push(data))
  assert.deepEqual(received, ['app', 'backend'])
})
