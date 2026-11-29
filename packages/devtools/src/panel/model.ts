// Hook-free panel model — owns the connectDevtools lifecycle and exposes each
// render slice as a store. Actions go through the reserved xplat-actions app
// channel; logs come from the xplat-logs engine backend. Behavior mirrors the
// retired vanilla panel (app/panel.js): bare outcomes map back to actions by
// requestId, logs subscribe on the backend ref's first appearance, and the log
// view keeps the newest 500 records.

import { createStore } from '@octane-xplat/ui/data'
import {
  connectDevtools,
  type BackendRef,
  type DevtoolsConnection,
  type DevtoolsServerRecord,
  type SessionSnapshot,
} from '../client.ts'

import type { DevSocket, SelectedElement } from '../types.ts'

export type DevSocketFactory = (url: string) => DevSocket | undefined

export type DevtoolsShortcut =
  | { tab: 'actions' | 'managed-dev'; session: string }
  | { tab: 'elements'; session: string; element: SelectedElement }

export interface LogLine {
  level: string
  line: string
  at?: string
}

export interface LogRecord extends LogLine {
  id: number
}

export function actionRunKey(sessionId: string, actionId: string): string {
  return JSON.stringify([sessionId, actionId])
}

export interface ActionRun {
  status: string
  result?: unknown
  error?: unknown
}

const LOG_KEEP = 500

export class PanelModel {
  readonly connState$ = createStore<'connecting' | 'live' | 'closed'>('connecting')
  readonly panel$ = createStore<string | null>(null)
  readonly sessions$ = createStore<readonly SessionSnapshot[]>([])
  readonly backends$ = createStore<readonly BackendRef[]>([])
  readonly logs$ = createStore<readonly LogRecord[]>([])
  readonly runs$ = createStore<ReadonlyMap<string, ActionRun>>(new Map())
  readonly motionRates$ = createStore<ReadonlyMap<string, number>>(new Map())
  readonly logTarget$ = createStore<string | null>(null)

  private conn: DevtoolsConnection | null = null
  private readonly requests = new Map<string, { key: string; sessionId: string }>()
  private readonly runs = new Map<string, ActionRun>()
  private logs: LogRecord[] = []
  private logCounter = 0
  private requestCounter = 0

  connect(
    record: DevtoolsServerRecord,
    socket?: DevSocketFactory,
    onShortcut?: (shortcut: DevtoolsShortcut) => void,
    desktopTabs?: readonly string[],
    beforeLogAppend?: () => void,
  ) {
    this.dispose()
    this.requests.clear()
    this.runs.clear()
    this.logs = []
    this.connState$.set('connecting')
    this.panel$.set(null)
    this.sessions$.set([])
    this.backends$.set([])
    this.logs$.set([])
    this.runs$.set(new Map())
    this.logTarget$.set(null)
    this.motionRates$.set(new Map())

    const conn = connectDevtools(record, { socket, desktopTabs })

    this.conn = conn

    conn.onState((state) => {
      this.connState$.set(state)
      this.panel$.set(conn.panel)
      // The ready frame seeds sessions/backends without firing their
      // listeners — read the snapshots when the connection goes live.
      if (state === 'live') {
        this.sessions$.set(conn.sessions())
        this.backends$.set(conn.backends())
        this.subscribeLogs()
      } else if (state === 'closed' && this.requests.size) {
        for (const { key } of this.requests.values()) {
          this.runs.set(key, {
            status: 'failed',
            error: 'Connection lost before a result arrived.',
          })
        }

        this.requests.clear()
        this.runs$.set(new Map(this.runs))
      }
    })

    conn.onSessions((sessions) => {
      this.sessions$.set(sessions)

      let changed = false

      for (const [requestId, request] of this.requests) {
        if (
          !sessions.some(
            ({ sessionId, state }) => sessionId === request.sessionId && state === 'ready',
          )
        ) {
          this.requests.delete(requestId)
          this.runs.set(request.key, {
            status: 'failed',
            error: 'The app disconnected before a result arrived.',
          })

          changed = true
        }
      }

      if (changed) {
        this.runs$.set(new Map(this.runs))
      }
    })

    conn.onBackends((backends) => {
      this.backends$.set(backends)
      this.subscribeLogs()
    })

    conn.subscribe((message) => {
      if (message.channel === 'xplat-devtools-shortcut' && message.from === 'app') {
        const shortcut = parseShortcut(message.session, message.data)

        if (shortcut) {
          onShortcut?.(shortcut)
        }
      }

      if (
        message.channel === 'xplat-motion' &&
        message.from === 'app' &&
        isMotionState(message.data)
      ) {
        const rates = new Map(this.motionRates$.getSnapshot())

        rates.set(message.session, message.data.rate)
        this.motionRates$.set(rates)
      }

      if (
        message.channel === 'xplat-actions' &&
        message.from === 'app' &&
        isOutcome(message.data)
      ) {
        const requestId = message.data.outcome.requestId
        const request = this.requests.get(requestId)

        if (request?.sessionId === message.session) {
          this.requests.delete(requestId)
          this.runs.set(request.key, message.data.outcome)
          this.runs$.set(new Map(this.runs))
        }
      }

      if (message.channel === 'xplat-logs' && isLogFrame(message.data)) {
        beforeLogAppend?.()
        this.logs.push(
          ...message.data.records.map((record) => ({ ...record, id: ++this.logCounter })),
        )

        if (this.logs.length > LOG_KEEP) {
          this.logs.splice(0, this.logs.length - LOG_KEEP)
        }

        this.logs$.set([...this.logs])
      }
    })

    this.connState$.set(conn.state)
    this.panel$.set(conn.panel)
    this.subscribeLogs()
  }

  /** The live panel connection — panel plugins talk to sessions/backends
   *  through it instead of opening their own. */
  get connection(): DevtoolsConnection | null {
    return this.conn
  }

  requestMotionRate(session: SessionSnapshot, rate?: number) {
    return (
      this.conn?.sendToApp('xplat-motion', session.sessionId, {
        type: rate === undefined ? 'get' : 'set',
        requestId: nextRequestId(++this.requestCounter),
        rate,
      }) ?? false
    )
  }

  invoke(session: SessionSnapshot, actionId: string, input: Record<string, unknown> = {}) {
    const requestId = nextRequestId(++this.requestCounter)
    const key = actionRunKey(session.sessionId, actionId)

    if (this.runs.get(key)?.status === 'running') {
      return
    }

    const sent = this.conn?.sendToApp('xplat-actions', session.sessionId, {
      type: 'invoke',
      requestId,
      actionId,
      input,
    })

    if (sent) {
      this.requests.set(requestId, { key, sessionId: session.sessionId })
    }

    this.runs.set(
      key,
      sent
        ? { status: 'running' }
        : { status: 'failed', error: 'Could not send the action. Check the app connection.' },
    )

    this.runs$.set(new Map(this.runs))
  }

  clearLogs() {
    this.logs = []
    this.logs$.set([])
  }

  dispose() {
    this.conn?.close()
    this.conn = null
  }

  private subscribeLogs() {
    const backend = this.backends$.getSnapshot().find((ref) => ref.channel === 'xplat-logs')

    if (!backend || backend.targetId === this.logTarget$.getSnapshot() || !this.conn) {
      return
    }

    this.logTarget$.set(backend.targetId)
    this.conn.sendToBackend('xplat-logs', backend.targetId, { type: 'subscribe' })
  }
}

function isOutcome(
  data: unknown,
): data is { type: 'outcome'; outcome: ActionRun & { requestId: string } } {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as { type?: unknown }).type === 'outcome' &&
    typeof (data as { outcome?: { requestId?: unknown } }).outcome?.requestId === 'string'
  )
}

function isLogFrame(data: unknown): data is { records: LogLine[] } {
  return (
    typeof data === 'object' &&
    data !== null &&
    Array.isArray((data as { records?: unknown }).records)
  )
}

function nextRequestId(counter: number): string {
  const crypto = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto

  return typeof crypto?.randomUUID === 'function'
    ? crypto.randomUUID()
    : `req-${Date.now()}-${counter}`
}

function isMotionState(value: unknown): value is { type: 'state'; rate: number } {
  return (
    !!value &&
    typeof value === 'object' &&
    'type' in value &&
    value.type === 'state' &&
    'rate' in value &&
    typeof value.rate === 'number' &&
    value.rate > 0 &&
    value.rate <= 1
  )
}

function parseShortcut(session: string, data: unknown): DevtoolsShortcut | undefined {
  if (!data || typeof data !== 'object' || !('tab' in data)) {
    return
  }

  if (data.tab === 'actions' || data.tab === 'managed-dev') {
    return { tab: data.tab, session }
  }

  if (data.tab !== 'elements' || !('element' in data)) {
    return
  }

  const element = data.element

  if (!element || typeof element !== 'object') {
    return
  }

  if (!('tag' in element) || typeof element.tag !== 'string') {
    return
  }

  if (!('id' in element) || typeof element.id !== 'string') {
    return
  }

  if (!('path' in element) || typeof element.path !== 'string') {
    return
  }

  if (!('classes' in element) || !Array.isArray(element.classes)) {
    return
  }

  return {
    tab: 'elements',
    session,
    element: {
      tag: element.tag,
      id: element.id,
      path: element.path,
      classes: element.classes.filter((name): name is string => typeof name === 'string'),
      styleIds:
        'styleIds' in element && Array.isArray(element.styleIds)
          ? element.styleIds.filter((id): id is string => typeof id === 'string')
          : [],
      component:
        'component' in element && typeof element.component === 'string'
          ? element.component
          : undefined,
    },
  }
}
