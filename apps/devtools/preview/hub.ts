import type {
  BackendRef,
  DevSocket,
  DevSocketFactory,
  DevtoolsServerRecord,
  SessionSnapshot,
} from '@octane-xplat/devtools/panel'

import type { PanelToServer } from '@octane-xplat/tweaks/protocol'
import type { PanelInboundFrame } from '../../../packages/devtools/src/types.ts'
import {
  defaultSettings,
  scenarioHasTargets,
  type PreviewCommand,
  type PreviewSettings,
  type Scenario,
} from './settings.ts'

import { createTweaksFixture, previewElement } from './tweaks.ts'

export type PreviewHub = {
  socketFor(scenario: Scenario): DevSocketFactory
  configure(settings: PreviewSettings): void
  run(command: PreviewCommand): void
  present(data: unknown): boolean
}

export const previewRecord: DevtoolsServerRecord = {
  appRoot: '/fixture/devtools-preview',
  endpoint: 'http://127.0.0.1:0/rpc',
  instanceId: '0'.repeat(32),
  devtoolsToken: '0'.repeat(64),
}

const startedAt = '2026-01-01T12:00:00.000Z'
const sessions: SessionSnapshot[] = [
  { target: 'web', platform: 'web', label: 'Demo storefront' },
  { target: 'macos', platform: 'macos', label: 'Demo desktop' },
].map(({ target, platform, label }) => ({
  sessionId: target,
  targetId: target,
  appInstanceId: `preview-${target}`,
  platform,
  appLabel: label,
  registryRevision: 1,
  state: 'ready',
  ownership: 'managed',
  origin: 'fixture',
  readiness: 'ready',
  connectedAt: startedAt,
  disconnectedAt: '',
  actions: [
    { id: 'refresh-catalog', title: 'Refresh catalog', group: 'Catalog', availability: { ready: true } },
    ...(target === 'web'
      ? [
          {
            id: 'seed-inventory',
            title: 'Seed demo inventory',
            group: 'Catalog',
            input: { fields: { count: { type: 'integer' } } },
          },
          { id: 'clear-cart', title: 'Clear demo cart', group: 'Checkout' },
          {
            id: 'simulate-decline',
            title: 'Simulate a declined payment',
            group: 'Checkout',
            input: { fields: { reason: { type: 'string', default: 'card_declined' } } },
          },
        ]
      : []),
  ],
  channels: [
    { id: 'xplat-actions', version: 1 },
    { id: 'xplat-motion', version: 1 },
  ],
}))

const backends: BackendRef[] = [
  { channel: 'xplat-logs', targetId: 'engine' },
  { channel: 'tweaks', targetId: 'web' },
]

const platforms = ['web', 'macos', 'ios', 'android', 'linux', 'windows']
const crowdedSessions: SessionSnapshot[] = [
  ...sessions,
  ...Array.from({ length: 22 }, (_, index): SessionSnapshot => {
    const platform = platforms[index % platforms.length]
    const sessionId = `demo-${String(index + 1).padStart(2, '0')}`
    const state = index % 7 === 0 ? 'disconnected' : index % 5 === 0 ? 'starting' : 'ready'

    return {
      ...sessions[0],
      sessionId,
      targetId: platform,
      appInstanceId: sessionId,
      platform,
      appLabel:
        platform === 'macos'
          ? 'Demo desktop'
          : 'Demo storefront with a long application name for layout checks',
      state,
      readiness: state,
      disconnectedAt: state === 'disconnected' ? startedAt : '',
    }
  }),
]

type PanelRequest =
  | { type?: never; protocol: 'octane-devtools' }
  | { type: 'channel'; channel: 'xplat-logs'; targetId: 'engine'; data: { type: 'subscribe' } }
  | { type: 'channel'; channel: 'tweaks'; targetId: 'web'; data: PanelToServer }
  | {
      type: 'channel'
      channel: 'xplat-actions'
      session: string
      data: { type: 'invoke'; requestId: string; actionId: string; input: Record<string, unknown> }
    }
  | {
      type: 'channel'
      channel: 'xplat-motion'
      session: string
      data: { type: 'get'; requestId: string } | { type: 'set'; requestId: string; rate: number }
    }

export function createPreviewHub(): PreviewHub {
  const tweaks = createTweaksFixture(previewRecord.appRoot)
  const motionRates = new Map<string, number>()
  let settings = defaultSettings
  let logNumber = 0
  let active:
    | {
        emit(frame: PanelInboundFrame): void
        emitLogs(count: number): void
        close(): void
      }
    | undefined

  function socketFor(scenario: Scenario): DevSocketFactory {
    return () => {
      const hasTargets = scenarioHasTargets(scenario)
      const availableSessions = {
        live: sessions,
        single: sessions.slice(0, 1),
        crowded: crowdedSessions,
        empty: [],
        connecting: [],
        closed: [],
      }[scenario]
      let logTimer: ReturnType<typeof setInterval> | undefined
      const actionTimers = new Set<ReturnType<typeof setTimeout>>()

      const emit = (frame: PanelInboundFrame) => {
        if (socket.readyState === 1) {
          socket.onmessage?.({ data: JSON.stringify(frame) })
        }
      }

      const emitLogs = (count: number) => {
        if (count === 0) {
          return
        }

        emit({
          type: 'channel',
          from: 'backend',
          channel: 'xplat-logs',
          targetId: 'engine',
          data: {
            records: Array.from({ length: count }, () => {
              const number = ++logNumber
              const target = number % 2 === 1 ? 'web' : 'macos'
              const failed = number % 17 === 0
              const line = failed
                ? `[${target}] Catalog refresh failed (${number})\n  at refreshCatalog (src/catalog/cache.ts:48)\n  at reloadStorefront (src/App.tsrx:62)`
                : number % 5 === 0
                  ? `[${target}] Catalog refresh (${number}) is using cached inventory while the remote catalog is unavailable.`
                  : `[${target}] Preview heartbeat ${number}`

              return {
                level: failed ? 'error' : number % 5 === 0 ? 'warn' : 'info',
                line,
                at: new Date(Date.parse(startedAt) + number * 1000).toISOString(),
              }
            }),
          },
        })
      }

      function receive(frame: PanelRequest) {
        if (socket.readyState !== 1) {
          return
        }

        if (!frame.type && frame.protocol === 'octane-devtools') {
          if (hasTargets) {
            active = controls
          }

          emit({
            type: 'ready',
            panel: 'preview',
            sessions: availableSessions,
            backends: hasTargets ? backends : [],
          })
        }

        if (frame.type !== 'channel' || !hasTargets) {
          return
        }

        switch (frame.channel) {
          case 'xplat-logs':
            if (frame.data.type === 'subscribe' && logTimer === undefined) {
              emitLogs(295)
              logTimer = setInterval(() => emitLogs(settings.logsPerSecond), 1000)
            }

            break
          case 'xplat-actions': {
            const failed = settings.failActions
            const timer = setTimeout(
              () => {
                actionTimers.delete(timer)
                emit({
                  type: 'channel',
                  channel: frame.channel,
                  from: 'app',
                  session: frame.session,
                  data: {
                    type: 'outcome',
                    outcome: {
                      requestId: frame.data.requestId,
                      ...(failed
                        ? {
                            status: 'failed',
                            error: { message: 'Simulated catalog refresh failed' },
                          }
                        : {
                            status: 'succeeded',
                            result: { items: frame.data.input.count ?? 24, target: frame.session },
                          }),
                    },
                  },
                })
              },
              settings.slowActions ? 5000 : 300,
            )

            actionTimers.add(timer)
            break
          }
          case 'xplat-motion':
            if (frame.data.type === 'set') {
              motionRates.set(frame.session, frame.data.rate)
            }

            emit({
              type: 'channel',
              channel: frame.channel,
              from: 'app',
              session: frame.session,
              data: { type: 'state', rate: motionRates.get(frame.session) ?? 1 },
            })

            break
          case 'tweaks':
            for (const data of tweaks.receive(frame.data)) {
              emit({
                type: 'channel',
                channel: frame.channel,
                from: 'backend',
                targetId: frame.targetId,
                data,
              })
            }

            break
        }
      }

      const socket: DevSocket = {
        readyState: 0,
        onopen: null,
        onmessage: null,
        onerror: null,
        onclose: null,
        send(data) {
          // The real panel client is the sole sender on this in-memory socket.
          const frame = JSON.parse(data) as PanelRequest

          queueMicrotask(() => receive(frame))
        },
        close() {
          if (socket.readyState === 3) {
            return
          }

          socket.readyState = 3
          if (active === controls) {
            active = undefined
          }

          clearInterval(logTimer)
          for (const timer of actionTimers) {
            clearTimeout(timer)
          }

          actionTimers.clear()
          socket.onclose?.({ code: 1000, reason: 'Preview connection closed' })
        },
      }

      const controls = { emit, emitLogs, close: socket.close }

      queueMicrotask(() => {
        if (socket.readyState !== 0 || scenario === 'connecting') {
          return
        }

        if (scenario === 'closed') {
          socket.close()
          return
        }

        socket.readyState = 1
        socket.onopen?.()
      })

      return socket
    }
  }

  function present(data: unknown): boolean {
    if (!active) {
      return false
    }

    active.emit({
      type: 'channel',
      channel: 'xplat-devtools-shortcut',
      from: 'app',
      session: 'web',
      data,
    })

    return true
  }

  return {
    socketFor,
    present,
    configure(next) {
      settings = next
    },
    run(command) {
      switch (command) {
        case 'burst':
          active?.emitLogs(1000)
          break
        case 'inspect':
          present({ tab: 'elements', element: previewElement })
          break
        case 'drop':
          active?.close()
          break
      }
    },
  }
}
