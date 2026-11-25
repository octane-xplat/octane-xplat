/** @jsxImportSource @octane-xplat/jsx */
// Shared devtools panel shell — Sessions/Actions/Logs tabs driven by a
// connectDevtools session. The web build wraps this in a server picker; the
// macOS app mounts one App per discovered record (the window is the picker).
import './styles'
import { useEffect, useLazyRef, useRef, useState } from 'octane'
import { useStore } from '@octane-xplat/ui/data'
import {
  Spinner,
  Button,
  HStack,
  Icon,
  IconButton,
  Tooltip,
  Pressable,
  Popover,
  ScrollableArea,
  Text,
  TextInput,
  VStack,
  View,
  type ScrollableAreaHandle,
} from '@octane-xplat/ui'

import type { DevtoolsServerRecord, SessionSnapshot } from '../client.ts'
import type { DevSocket } from '../types.ts'
import { devtoolsPlatform } from './icons.ts'
import { bindLogCopy, isLogViewportAtEnd, logRowInput, observeLogViewport } from './log-scroll'
import {
  actionRunKey,
  PanelModel,
  type ActionRun,
  type LogRecord,
  type SelectedElement,
} from './model'
import { resolveDevtoolsPanelPlugins, type DevtoolsPanelPlugin } from './plugin.ts'

export interface DevtoolsPanelProps {
  /** The dev-server discovery record this panel connects to. */
  record: DevtoolsServerRecord
  /** Socket factory override — macOS passes nwDevSocket (no host WebSocket). */
  socket?: (url: string) => DevSocket | undefined
  /** Panel plugins appended after the built-in tabs. */
  plugins?: readonly DevtoolsPanelPlugin[]
  /** Tab to show on mount; ignored when it names no known tab. */
  initialTab?: string
  onPresent?: () => void
}

const TABS = [
  { id: 'sessions', label: 'Sessions', icon: 'devtools-devices' },
  { id: 'actions', label: 'Actions', icon: 'devtools-bolt' },
  { id: 'elements', label: 'Elements', icon: 'devtools-devices' },
  { id: 'logs', label: 'Logs', icon: 'devtools-terminal-2' },
] as const

const LOG_DISPLAY = 300

function SessionRow(props: { session: SessionSnapshot; model: PanelModel }) @{
  const session = props.session
  const platform = devtoolsPlatform(session.platform)
  const pending = session.state === 'starting' || session.state === 'connecting'
  const status = pending
    ? 'Waiting for app to connect'
    : session.state === 'disconnected'
      ? 'App disconnected'
      : 'App session unavailable'

  const anchor = useRef<object | null>(null)
  const [open, setOpen] = useState(false)
  const rates = useStore(props.model.motionRates$)
  const rate = rates.get(session.sessionId)
  const supported =
    session.state === 'ready' &&
    session.channels.some((channel) => channel.id === 'xplat-motion' && channel.version === 1)

  useEffect(() => {
    if (open && supported) {
      props.model.requestMotionRate(session)
    }
  }, [open, supported, session.sessionId])

  <HStack className="dt-row">
    <Text className="dt-name">{session.sessionId.slice(0, 8)}</Text>
    <HStack className="dt-platform">
      @if (platform) {
        <Icon name={platform.icon} size={15} />
      }
      <Text className="dt-meta">{platform?.label ?? session.platform}</Text>
    </HStack>
    <HStack className="dt-right">
      @if (session.state !== 'ready') {
        <Tooltip
          content={status}
          trigger={
            <View accessibilityLabel={status} accessible web={{ tabIndex: 0 }}>
              @if (pending) {
                <Spinner size="xsm" />
              } @else {
                <Icon name="devtools-alert-triangle" color="#925817" size={16} />
              }
            </View>
          }
        />
      }
      <View ref={anchor}>
        <IconButton
          icon="devtools-settings"
          label="Session settings"
          tooltip="Session settings"
          onPress={() => setOpen(!open)}
        />
      </View>
    </HStack>
    <Popover
      anchor={anchor}
      open={open}
      onDismiss={() => setOpen(false)}
      placement="bottom"
      alignment="end"
    >
      <VStack className="dt-session-settings">
        <Text className="dt-name">Motion speed</Text>
        @if (supported) {
          <>
            <Text className="dt-meta">
              {rate === undefined ? 'Reading speed…' : `${rate}×`}
            </Text>
            <HStack className="dt-right">
              <Button
                label="Normal (1×)"
                onPress={() => props.model.requestMotionRate(session, 1)}
              />
              <Button
                label="Slow (0.25×)"
                onPress={() => props.model.requestMotionRate(session, 0.25)}
              />
            </HStack>
            <Text className="dt-meta">Also slows delays tied to animations.</Text>
          </>
        } @else {
          <Text className="dt-meta">Unavailable for this session.</Text>
        }
      </VStack>
    </Popover>
  </HStack>
}

function ActionRow(props: {
  action: NonNullable<SessionSnapshot['actions']>[number]
  run: ActionRun | undefined
  onRun: (input: Record<string, unknown>) => void
}) @{
  const action = props.action
  const run = props.run
  const [input, setInput] = useState('{}')
  const [inputError, setInputError] = useState(false)
  const takesInput = Object.keys(action.input?.fields ?? {}).length > 0

  const runAction = () => {
    if (!takesInput) {
      props.onRun({})
      return
    }

    try {
      const value: unknown = JSON.parse(input)
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        setInputError(true)
        return
      }
      props.onRun(Object.fromEntries(Object.entries(value)))
      setInputError(false)
    } catch {
      setInputError(true)
    }
  }

  <>
    <HStack className="dt-row">
      <Text className="dt-name">{action.id}</Text>
      {action.title ? <Text className="dt-meta">{action.title}</Text> : null}
      <HStack className="dt-right">
        @if (action.availability?.ready === false) {
          <Text className="dt-meta">unavailable</Text>
        } @else {
          <Button
            className="dt-run"
            label="Run"
            icon="devtools-player-play"
            isLoading={run?.status === 'running'}
            onPress={runAction}
          />
        }
      </HStack>
    </HStack>
    @if (takesInput) {
      <>
        <TextInput
          accessibilityLabel={`JSON arguments for ${action.title ?? action.id}`}
          value={input}
          onChange={setInput}
        />
        @if (inputError) {
          <Text className="dt-meta">Enter arguments as a JSON object.</Text>
        }
      </>
    }
    @if (run && run.status !== 'running') {
      <VStack className={['dt-outcome', `dt-outcome-${run.status}`]}>
        <Text className="dt-outcome-status">{run.status}</Text>
        {run.error ? (
          <Text className="dt-pre">{JSON.stringify(run.error, null, 2)}</Text>
        ) : null}
        {run.result !== undefined ? (
          <Text className="dt-pre">{JSON.stringify(run.result, null, 2)}</Text>
        ) : null}
      </VStack>
    }
  </>
}

function LogRow(props: {
  record: LogRecord
  selected: boolean
  select: (extend: boolean) => void
}) @{
  const record = props.record
  const severity = record.level === 'error' ? 'error' : record.level === 'warn' ? 'warn' : 'info'
  const icon =
    severity === 'error'
      ? 'devtools-circle-x'
      : severity === 'warn'
        ? 'devtools-alert-triangle'
        : 'devtools-info-circle'

  <Pressable
    className={['dt-log-line', `dt-log-${severity}`, props.selected && 'dt-log-selected']}
    accessibilityState={{ selected: props.selected }}
    {...logRowInput(props.select)}
  >
    <Text className="dt-at">{(record.at ?? '').slice(11, 19)}</Text>
    <Tooltip
      content={record.level}
      trigger={
        <View className="dt-level">
          <Icon name={icon} size={14} accessibilityLabel={record.level} />
        </View>
      }
    />
    <Text className="dt-text">{record.line}</Text>
  </Pressable>
}

export function App(props: DevtoolsPanelProps) @{
  const model = useLazyRef(() => new PanelModel())
  const plugins = useLazyRef(() => resolveDevtoolsPanelPlugins(props.plugins ?? []))
  const tabs = [
    ...TABS,
    ...plugins.current.map((plugin) => ({ id: plugin.id, label: plugin.title, icon: plugin.icon })),
  ]

  const [tab, setTab] = useState<string>(
    tabs.some((item) => item.id === props.initialTab) ? props.initialTab! : 'sessions',
  )

  const [connectionVersion, setConnectionVersion] = useState(0)
  const [actionSession, setActionSession] = useState<string | null>(null)
  const [selectedElement, setSelectedElement] = useState<SelectedElement | null>(null)

  const scrollRef = useRef<ScrollableAreaHandle | null>(null)
  const visibleTab = useRef(tab)
  const previousTab = useRef<string | null>(null)
  const followLogs = useRef(false)
  const [atLogEnd, setAtLogEnd] = useState(true)
  const [logQuery, setLogQuery] = useState('')
  const [logSelection, setLogSelection] = useState<{ anchor: number; end: number } | null>(null)
  const copyableLogs = useRef<string | undefined>(undefined)

  const updateLogEnd = () => {
    const viewport = scrollRef.current?.native

    setAtLogEnd(!viewport || isLogViewportAtEnd(viewport))
  }

  const jumpToLogEnd = () => {
    scrollRef.current?.scrollToOffset({ block: Number.MAX_SAFE_INTEGER })
    updateLogEnd()
  }

  visibleTab.current = tab

  useEffect(() => {
    followLogs.current = false
    setActionSession(null)
    setSelectedElement(null)
    model.current.connect(
      props.record,
      props.socket,
      (shortcut) => {
        if (!tabs.some((item) => item.id === shortcut.tab)) return
        setTab(shortcut.tab)
        if (shortcut.tab === 'actions') setActionSession(shortcut.session)
        if (shortcut.tab === 'elements') setSelectedElement(shortcut.element)
        props.onPresent?.()
      },
      props.onPresent ? tabs.map((item) => item.id) : undefined,
      () => {
        // Sample the viewport before the incoming rows change its scroll extent.
        followLogs.current =
          visibleTab.current === 'logs' && isLogViewportAtEnd(scrollRef.current?.native)
      },
    )
    setConnectionVersion((version) => version + 1)
    return () => model.current.dispose()
  }, [props.record.instanceId, props.socket])

  const connState = useStore(model.current.connState$)
  const sessions = useStore(model.current.sessions$)
  const backends = useStore(model.current.backends$)
  const logs = useStore(model.current.logs$)
  const runs = useStore(model.current.runs$)
  const query = logQuery.trim().toLowerCase()
  const visibleLogs = logs
    .filter(
      (record) =>
        !query ||
        record.line.toLowerCase().includes(query) ||
        record.level.toLowerCase().includes(query),
    )
    .slice(-LOG_DISPLAY)

  const selectedLogs =
    logSelection && visibleLogs.some((record) => record.id === logSelection.anchor)
      ? visibleLogs.filter(
          (record) =>
            record.id >= Math.min(logSelection.anchor, logSelection.end) &&
            record.id <= Math.max(logSelection.anchor, logSelection.end),
        )
      : []

  const selectedIds = new Set(selectedLogs.map((record) => record.id))

  copyableLogs.current = selectedLogs.length
    ? selectedLogs
        .map((record) => [record.at, record.level, record.line].filter(Boolean).join(' '))
        .join('\n')
    : undefined

  useEffect(() => {
    if (tab === 'logs') {
      const viewport = scrollRef.current?.native
      const stopWatching = observeLogViewport(viewport, updateLogEnd)
      const stopCopy = bindLogCopy(viewport, () => copyableLogs.current)

      return () => {
        stopWatching()
        stopCopy()
      }
    }
  }, [tab])

  useEffect(() => {
    const enteringLogs = tab === 'logs' && previousTab.current !== 'logs'

    previousTab.current = tab

    if (tab === 'logs') {
      if (!query && logs.length && (enteringLogs || followLogs.current)) {
        jumpToLogEnd()
      } else {
        updateLogEnd()
      }
    }

    followLogs.current = false
  }, [logs, tab, query])

  const withActions = sessions.filter(
    (session) =>
      session.actions?.length &&
      (actionSession === null || session.sessionId === actionSession),
  )
  const pluginTab = plugins.current.find((plugin) => plugin.id === tab)
  const connection = model.current.connection

  <VStack className="dt-root">
    @if (connState !== 'live') {
      <HStack
        className={['dt-connection-banner', connState === 'closed' && 'dt-connection-closed']}
      >
        @if (connState === 'connecting') {
          <Spinner size="xsm" />
        } @else {
          <Icon name="devtools-alert-triangle" color="#9b2824" size={16} />
        }
        <Text className="dt-connection-message" accessibilityLiveRegion="polite">
          {connState === 'connecting'
            ? 'Connecting to dev server…'
            : 'Disconnected from dev server'}
        </Text>
      </HStack>
    }
    <HStack className="dt-nav">
      <HStack className="dt-tabs">
        @for (const item of tabs; key item.id) {
          <Tooltip
            content={item.label}
            trigger={
              <Pressable
                className={[
                  'dt-tab',
                  item.icon && 'dt-tab-with-icon',
                  tab === item.id && 'dt-tab-active',
                ]}
                accessibilityLabel={item.label}
                accessibilityState={{ selected: tab === item.id }}
                onPress={() => {
                   if (item.id === 'actions') setActionSession(null)
                   setTab(item.id)
                 }}
              >
                @if (item.icon) {
                  <Icon name={item.icon} size={16} />
                }
                <Text className="dt-tab-label">{item.label}</Text>
              </Pressable>
            }
          />
        }
      </HStack>
    </HStack>
    @if (pluginTab) {
      // Plugin tabs own their own scrolling — no dt-main ScrollableArea.
      <VStack className="dt-plugin-host">
        @if (connection) {
          // Plugins bind their subscriptions to the connection they mount with.
          <pluginTab.Panel
            key={connectionVersion}
            connection={connection}
            state={connState}
          />
        }
      </VStack>
    } @else {
      <VStack className="dt-viewport">
        @if (tab === 'logs') {
          <HStack className="dt-toolbar">
            <TextInput
              className="dt-log-search"
              accessibilityLabel="Find in logs"
              placeholder="Find in logs"
              value={logQuery}
              onChange={(value) => {
                setLogQuery(value)
                setLogSelection(null)
              }}
            />
            @if (selectedLogs.length) {
              <Text className="dt-copy-hint">{`⌘C Copy ${selectedLogs.length} ${selectedLogs.length === 1 ? 'row' : 'rows'}`}</Text>
            }
            <IconButton
              icon="devtools-eraser"
              label="Clear logs"
              tooltip="Clear logs"
              onPress={() => {
                setLogSelection(null)
                model.current.clearLogs()
              }}
            />
          </HStack>
        }
        <ScrollableArea className="dt-main" ref={scrollRef}>
          <VStack className="dt-content">
            @if (tab === 'sessions') {
              <>
                <Text
                  className={['dt-heading', 'dt-heading-first']}
                >{`Sessions (${sessions.length})`}</Text>
                @if (!sessions.length) {
                  <Text className="dt-empty">No app sessions connected.</Text>
                }
                @for (const session of sessions; key session.sessionId) {
                  <SessionRow session={session} model={model.current} />
                }
                <Text className="dt-heading">{`Backends (${backends.length})`}</Text>
                @if (!backends.length) {
                  <Text className="dt-empty">No engine backends connected.</Text>
                }
                @for (const backend of backends; key `${backend.channel}:${backend.targetId}`) {
                  <HStack className="dt-row">
                    <Text className="dt-name">{backend.channel}</Text>
                    <Text className="dt-meta">{backend.targetId}</Text>
                  </HStack>
                }
              </>
            } @else if (tab === 'elements') {
              @if (selectedElement) {
                <VStack className="dt-outcome">
                  <Text className="dt-name">{selectedElement.tag}</Text>
                  <Text className="dt-meta">{selectedElement.path}</Text>
                  @if (selectedElement.id) {
                    <Text className="dt-meta">{`ID: ${selectedElement.id}`}</Text>
                  }
                  @if (selectedElement.classes.length) {
                    <Text className="dt-meta">{`Classes: ${selectedElement.classes.join(' ')}`}</Text>
                  }
                </VStack>
              } @else {
                <Text className="dt-empty">
                  Hold Alt+Shift while clicking, or press Alt+Shift+I to inspect your next
                  click.
                </Text>
              }
            } @else if (tab === 'actions') {
              <>
                @if (actionSession !== null) {
                  <Text className={['dt-heading', 'dt-heading-first']}>
                    Run dev action
                  </Text>
                }
                @if (!withActions.length) {
                  <Text className="dt-empty">
                    {actionSession === null
                      ? 'No session declares dev actions.'
                      : 'No dev actions are available in this app instance.'}
                  </Text>
                }
                @for (const session of withActions; key session.sessionId) {
                  <>
                    <Text className={['dt-heading', 'dt-heading-first']}>
                      {`${session.sessionId.slice(0, 8)} — ${session.platform ?? 'app'}`}
                    </Text>
                    @for (const action of session.actions ?? []; key action.id) {
                      <ActionRow
                        action={action}
                        run={runs.get(actionRunKey(session, action.id))}
                        onRun={(input) =>
                          model.current.invoke(session, action.id, input)
                        }
                      />
                    }
                  </>
                }
              </>
            } @else {
              <>
                @if (!visibleLogs.length) {
                  <Text className="dt-empty">
                    {query ? 'No matching log records.' : 'No log records yet.'}
                  </Text>
                }
                <VStack
                  accessibilityLabel="Log rows"
                  web={{ role: 'listbox', 'aria-multiselectable': true }}
                >
                  @for (const record of visibleLogs; key record.id) {
                    <LogRow
                      record={record}
                      selected={selectedIds.has(record.id)}
                      select={(extend) =>
                        setLogSelection({
                          anchor:
                            extend && selectedLogs.length && logSelection
                              ? logSelection.anchor
                              : record.id,
                          end: record.id,
                        })
                      }
                    />
                  }
                </VStack>
              </>
            }
          </VStack>
        </ScrollableArea>
        @if (
          tab === 'logs' &&
          !query &&
          visibleLogs.length > 0 &&
          !atLogEnd
        ) {
          <View className="dt-log-jump">
            <IconButton
              className="dt-log-jump-button"
              icon="devtools-arrow-down"
              label="Jump to latest logs"
              tooltip="Jump to latest logs"
              variant="primary"
              onPress={jumpToLogEnd}
            />
          </View>
        }
      </VStack>
    }
  </VStack>
}
