import type { BackendRef, DevtoolsConnection, SessionSnapshot } from '../client.ts'

export function selectPanelSession(
  sessions: readonly SessionSnapshot[],
  selectedId: string | null,
): SessionSnapshot | undefined {
  if (selectedId !== null) {
    return sessions.find((session) => session.sessionId === selectedId && session.state === 'ready')
  }

  const ready = sessions.filter((session) => session.state === 'ready')

  return ready.length === 1 ? ready[0] : undefined
}

export function scopePanelConnection(
  connection: DevtoolsConnection,
  sessionId: string,
  targetId: string,
): DevtoolsConnection {
  const sessions = (items: readonly SessionSnapshot[]) =>
    items.filter((item) => item.sessionId === sessionId)
  const backends = (items: readonly BackendRef[]) =>
    items.filter((item) => item.targetId === targetId)

  return {
    get state() {
      return connection.state
    },
    get panel() {
      return connection.panel
    },
    sessions: () => sessions(connection.sessions()),
    backends: () => backends(connection.backends()),
    sendToApp: (channel, session, data) =>
      (session === sessionId || session === '*') && connection.sendToApp(channel, sessionId, data),
    sendToBackend: (channel, target, data) =>
      target === targetId && connection.sendToBackend(channel, targetId, data),
    subscribe: (listener) =>
      connection.subscribe((message) => {
        if (
          message.from === 'app' ? message.session === sessionId : message.targetId === targetId
        ) {
          listener(message)
        }
      }),
    onSessions: (listener) => connection.onSessions((items) => listener(sessions(items))),
    onBackends: (listener) => connection.onBackends((items) => listener(backends(items))),
    onState: (listener) => connection.onState(listener),
    onError: (listener) => connection.onError(listener),
    close: () => connection.close(),
  }
}
