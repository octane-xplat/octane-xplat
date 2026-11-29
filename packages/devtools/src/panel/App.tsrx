/** @jsxImportSource @octane-xplat/jsx */
// Shared devtools panel shell — Sessions/Actions/Logs tabs driven by a
// connectDevtools session. The web build wraps this in a server picker; the
// macOS app mounts one App per discovered record (the window is the picker).
import './styles'
import { useCallback, useEffect, useLazyRef, useRef, useState } from 'octane'
import { useStore } from '@octane-xplat/ui/data'
import {
  Spinner,
  Button,
  DropdownMenu,
  OverflowList,
  HStack,
  Icon,
  IconButton,
  Tooltip,
  Pressable,
  Popover,
  ScrollableArea,
  Text,
  TextInput,
  TabList,
  Tab,
  useTheme,
  VStack,
  View,
  type ScrollableAreaHandle,
} from '@octane-xplat/ui'

import type { DevtoolsServerRecord, SessionSnapshot } from '../client.ts'
import type { DevSocket } from '../types.ts'
import { devtoolsPlatform } from './icons.ts'
import {
  bindLogCopy,
  isLogViewportAtEnd,
  logRowInput,
  logRowRange,
  observeLogViewport,
  panelScrollOffset,
} from './log-scroll'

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
  /** Panel plugins. Tweaks and Styles precede the built-in tabs when installed. */
  plugins?: readonly DevtoolsPanelPlugin[]
  /** Tab to show on mount. Defaults to the first tab when omitted or unknown. */
  initialTab?: string
  onPresent?: () => void
  onReconnect?: () => void | Promise<void>
}

const TABS = [
  { id: 'actions', label: 'Actions', icon: 'devtools-bolt' },
  { id: 'logs', label: 'Logs', icon: 'devtools-terminal-2' },
  { id: 'sessions', label: 'Sessions', icon: 'devtools-devices' },
  { id: 'elements', label: 'Elements', icon: 'devtools-devices' },
] as const

const EDITOR_TAB_IDS = ['tweaks', 'styles']

const LOG_DISPLAY = 300

interface LogAnchor {
  id: number
  inset: number
}

function readLogAnchor(
  viewport: unknown,
  rows: ReadonlyMap<number, object>,
): LogAnchor | undefined {
  const offset = panelScrollOffset(viewport)

  for (const [id, row] of rows) {
    const range = logRowRange(viewport, row)

    if (range && range.end > offset) {
      return { id, inset: offset - range.start }
    }
  }
}

function SessionRow(props: {
  session: SessionSnapshot
  model: PanelModel
  showInstance: boolean
}) @{
  const { token } = useTheme()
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
    <VStack className="dt-session-name">
      <Text maxLines={1}>{session.appLabel || session.targetId}</Text>
      @if (props.showInstance) {
        <Text className="dt-meta">{session.sessionId.slice(0, 8)}</Text>
      }
    </VStack>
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
                <Icon
                  name="devtools-alert-triangle"
                  color={token('--color-text-yellow')}
                  size={16}
                />
              }
            </View>
          }
        />
      }
      <View ref={anchor}>
        <IconButton
          icon="devtools-settings"
          label="Session settings"
          tooltip={open ? undefined : 'Session settings'}
          variant="ghost"
          size="sm"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
        />
      </View>
    </HStack>
    <Popover
      anchor={anchor}
      open={open}
      className="dt-session-popover"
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
  target: string
  available: boolean
  run: ActionRun | undefined
  onRun: (input: Record<string, unknown>) => void
}) @{
  const { action, run } = props
  const title = action.title || action.id
  const fields = Object.entries(action.input?.fields ?? {})
  const [editing, setEditing] = useState(false)
  const [details, setDetails] = useState(false)
  const [values, setValues] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const available = props.available && action.availability?.ready !== false
  const running = run?.status === 'running'
  const failure = run?.error
  const errorMessage =
    failure &&
    typeof failure === 'object' &&
    'message' in failure &&
    typeof failure.message === 'string'
      ? failure.message
      : typeof failure === 'string'
        ? failure
        : JSON.stringify(failure)

  const submit = () => {
    const input: Record<string, unknown> = Object.create(null)

    for (const [name, field] of fields) {
      const value = values[name]
      const type = field && typeof field === 'object' && 'type' in field ? field.type : undefined

      if (value === undefined || (value.trim() === '' && type !== 'string')) {
        if (field && typeof field === 'object' && 'default' in field) {
          continue
        }

        setError(`Enter ${name}.`)
        return
      }

      try {
        input[name] = type === 'string' ? value : JSON.parse(value)
      } catch {
        setError(`Enter a valid ${String(type ?? 'JSON value')} for ${name}.`)
        return
      }
    }

    setError('')
    setDetails(false)
    props.onRun(input)
  }

  <VStack className="dt-action">
    <HStack className="dt-row">
      <Text className="dt-action-name">{title}</Text>
      @if (available && !editing) {
        <Button
          label={fields.length ? 'Configure…' : 'Run'}
          icon="devtools-player-play"
          accessibilityLabel={`${fields.length ? 'Configure' : 'Run'} ${title} on ${props.target}`}
          size="sm"
          isLoading={running}
          onPress={() => (fields.length ? setEditing(true) : submit())}
        />
      }
    </HStack>
    @if (!available) {
      <Text className="dt-meta dt-action-feedback">
        {action.availability?.reason ?? 'App session unavailable'}
      </Text>
    }
    @if (editing && available) {
      <VStack className="dt-action-form" corners={6}>
        @for (const [name, field] of fields; key name) {
          <TextInput
            label={name}
            placeholder={
              field && typeof field === 'object' && 'default' in field
                ? String(field.default)
                : undefined
            }
            value={values[name] ?? ''}
            onChange={(value) =>
              setValues((previous) => ({ ...previous, [name]: value }))
            }
          />
        }
        @if (error) {
          <Text className="dt-action-error" accessibilityLiveRegion="polite">
            {error}
          </Text>
        }
        <HStack className="dt-action-buttons">
          <Button
            label="Cancel"
            size="sm"
            variant="ghost"
            onPress={() => setEditing(false)}
          />
          <Button
            label={`Run on ${props.target}`}
            size="sm"
            variant="primary"
            icon="devtools-player-play"
            isLoading={running}
            onPress={submit}
          />
        </HStack>
      </VStack>
    }
    @if (run && !running) {
      <VStack className={['dt-outcome', `dt-outcome-${run.status}`]} corners={6}>
        <HStack className="dt-action-buttons">
          <Text className="dt-outcome-status" accessibilityLiveRegion="polite">
            {run.status === 'succeeded'
              ? 'Succeeded'
              : run.status === 'failed'
                ? 'Failed'
                : run.status}
          </Text>
          @if (run.result !== undefined) {
            <Button
              label={details ? 'Hide details' : 'Details'}
              size="sm"
              variant="ghost"
              onPress={() => setDetails(!details)}
            />
          }
        </HStack>
        @if (errorMessage) {
          <Text className="dt-action-error">{errorMessage}</Text>
        }
        @if (details && run.result !== undefined) {
          <Text className="dt-pre">{JSON.stringify(run.result, null, 2)}</Text>
        }
      </VStack>
    }
  </VStack>
}

function LogRow(props: {
  record: LogRecord
  rows: Map<number, object>
  selected: boolean
  select: (extend: boolean) => void
}) @{
  const record = props.record
  const bind = useCallback(
    (row: object | null) => {
      if (row) {
        props.rows.set(record.id, row)
      } else {
        props.rows.delete(record.id)
      }
    },
    [props.rows, record.id],
  )

  const severity = record.level === 'error' ? 'error' : record.level === 'warn' ? 'warn' : 'info'
  const icon =
    severity === 'error'
      ? 'devtools-circle-x'
      : severity === 'warn'
        ? 'devtools-alert-triangle'
        : 'devtools-info-circle'

  <Pressable
    ref={bind}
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
  const { token } = useTheme()
  const model = useLazyRef(() => new PanelModel())
  const plugins = useLazyRef(() => resolveDevtoolsPanelPlugins(props.plugins ?? []))
  const pluginTabs = plugins.current.map(({ id, title, icon }) => ({ id, label: title, icon }))
  const tabs = [
    ...EDITOR_TAB_IDS.flatMap((id) => pluginTabs.filter((item) => item.id === id)),
    ...TABS,
    ...pluginTabs.filter(({ id }) => !EDITOR_TAB_IDS.includes(id)),
  ]

  const [tab, setTab] = useState<string>(
    tabs.find((item) => item.id === props.initialTab)?.id ?? tabs[0].id,
  )

  const [connectionVersion, setConnectionVersion] = useState(0)
  const [actionSession, setActionSession] = useState<string | null>(null)
  const [selectedElement, setSelectedElement] = useState<SelectedElement | null>(null)
  const [retry, setRetry] = useState(0)
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false)

  const scrollRef = useRef<ScrollableAreaHandle | null>(null)
  const visibleTab = useRef(tab)
  const previousTab = useRef<string | null>(null)
  const logRows = useLazyRef(() => new Map<number, object>())
  const pausedLogAnchor = useRef<LogAnchor | undefined>(undefined)
  const pendingLogAnchor = useRef<LogAnchor | undefined>(undefined)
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
    pendingLogAnchor.current = undefined
    scrollRef.current?.scrollToOffset({ block: Number.MAX_SAFE_INTEGER })
    updateLogEnd()
  }

  visibleTab.current = tab

  useEffect(() => {
    followLogs.current = false
    pendingLogAnchor.current = undefined
    pausedLogAnchor.current = undefined
    setActionSession(null)
    setSelectedElement(null)
    model.current.connect(
      props.record,
      props.socket,
      (shortcut) => {
        if (!tabs.some((item) => item.id === shortcut.tab)) {
          return
        }

        if (visibleTab.current === 'logs') {
          const viewport = scrollRef.current?.native

          pausedLogAnchor.current = isLogViewportAtEnd(viewport)
            ? undefined
            : readLogAnchor(viewport, logRows.current)
        }

        setTab(shortcut.tab)
        if (shortcut.tab === 'actions') {
          setActionSession(shortcut.session)
        }

        if (shortcut.tab === 'elements') {
          setSelectedElement(shortcut.element)
        }

        props.onPresent?.()
      },
      props.onPresent ? tabs.map((item) => item.id) : undefined,
      () => {
        // Sample the viewport before the incoming rows change its scroll extent.
        if (visibleTab.current === 'logs' && !pendingLogAnchor.current && !followLogs.current) {
          const viewport = scrollRef.current?.native

          followLogs.current = isLogViewportAtEnd(viewport)
          if (!followLogs.current) {
            pendingLogAnchor.current = readLogAnchor(viewport, logRows.current)
          }
        }
      },
    )

    setConnectionVersion((version) => version + 1)
    return () => model.current.dispose()
  }, [props.record.instanceId, props.socket, retry])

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
      const anchor = enteringLogs ? pausedLogAnchor.current : pendingLogAnchor.current

      if (anchor) {
        const handle = scrollRef.current
        const range = logRowRange(handle?.native, logRows.current.get(anchor.id))

        handle?.scrollToOffset({ block: range ? range.start + anchor.inset : 0 })
        updateLogEnd()
      } else if (!query && logs.length && (enteringLogs || followLogs.current)) {
        jumpToLogEnd()
      } else {
        updateLogEnd()
      }
    }

    followLogs.current = false
    pendingLogAnchor.current = undefined
  }, [logs, tab, query])

  const withActions = sessions.filter(
    (session) =>
      session.actions?.length && (actionSession === null || session.sessionId === actionSession),
  )

  const pluginTab = plugins.current.find((plugin) => plugin.id === tab)
  const connection = model.current.connection

  const selectTab = (next: string) => {
    if (tab === 'logs' && next !== tab) {
      const viewport = scrollRef.current?.native

      pausedLogAnchor.current =
        !query && isLogViewportAtEnd(viewport)
          ? undefined
          : readLogAnchor(viewport, logRows.current)
    }

    if (next === 'actions') {
      setActionSession(null)
    }

    setTab(next)
  }

  <VStack className="dt-root">
    @if (connState !== 'live') {
      <HStack
        className={['dt-connection-banner', connState === 'closed' && 'dt-connection-closed']}
      >
        @if (connState === 'connecting') {
          <Spinner size="xsm" />
        } @else {
          <Icon
            name="devtools-alert-triangle"
            color={token('--color-text-red')}
            size={16}
          />
        }
        <Text className="dt-connection-message" accessibilityLiveRegion="polite">
          {connState === 'connecting'
            ? 'Connecting to dev server…'
            : 'Disconnected from dev server'}
        </Text>
        @if (connState === 'closed') {
          <Button
            label="Reconnect"
            icon="devtools-refresh"
            size="sm"
            variant="ghost"
            onPress={async () => {
              await props.onReconnect?.()
              setRetry((value) => value + 1)
            }}
          />
        }
      </HStack>
    }
    <TabList
      className="dt-nav"
      value={tab}
      onChange={selectTab}
      role="tablist"
      size="sm"
      overflow="visible"
    >
      <OverflowList
        className="dt-nav-items"
        behavior="observeParent"
        gap={0}
        overflowRenderer={(items) => (
          <DropdownMenu
            placement="bottom"
            alignment="end"
            menuWidth={104}
            menuClassName="dt-tab-overflow-menu"
            button={{
              label: 'More tabs',
              icon: 'devtools-dots',
              isIconOnly: true,
              size: 'sm',
              variant: 'ghost',
              web: { 'data-tab-menu': '' },
            }}
            items={items.map(({ index }) => {
              const item = tabs[index]

              return {
                type: 'action',
                key: item.id,
                label: item.label,
                icon: item.icon,
                description: item.id === tab ? 'Current tab' : undefined,
                onSelect: () => selectTab(item.id),
              }
            })}
          />
        )}
        children={tabs.map((item) => (
          <Tab
            key={item.id}
            className="dt-tab"
            value={item.id}
            label={item.label}
            icon={item.icon}
            panelId={`dt-panel-${item.id}`}
          />
        ))}
      />
    </TabList>
    @if (pluginTab) {
      // Plugin tabs own their own scrolling — no dt-main ScrollableArea.
      <VStack
        className="dt-plugin-host"
        id={`dt-panel-${tab}`}
        web={{ role: 'tabpanel', 'aria-label': tabs.find((item) => item.id === tab)?.label }}
      >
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
      <VStack
        className="dt-viewport"
        id={`dt-panel-${tab}`}
        web={{ role: 'tabpanel', 'aria-label': tabs.find((item) => item.id === tab)?.label }}
      >
        @if (tab === 'logs') {
          <HStack className="dt-toolbar">
            <VStack className="dt-log-search">
              <TextInput
                size="sm"
                accessibilityLabel="Find in logs"
                placeholder="Find in logs"
                value={logQuery}
                onChange={(value) => {
                  pendingLogAnchor.current = undefined
                  setLogQuery(value)
                  setLogSelection(null)
                }}
              />
            </VStack>
            @if (selectedLogs.length) {
              <Text className="dt-copy-hint">{`⌘C Copy ${selectedLogs.length} ${selectedLogs.length === 1 ? 'row' : 'rows'}`}</Text>
            }
            <IconButton
              icon="devtools-eraser"
              label="Clear logs"
              tooltip="Clear logs"
              size="sm"
              variant="ghost"
              onPress={() => {
                pendingLogAnchor.current = undefined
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
                  <SessionRow
                    {session}
                    model={model.current}
                    showInstance={sessions.some(
                      (other) =>
                        other !== session &&
                        other.platform === session.platform &&
                        (other.appLabel || other.targetId) ===
                          (session.appLabel || session.targetId),
                    )}
                  />
                }
                <Button
                  className="dt-diagnostics"
                  label="Diagnostics"
                  icon={diagnosticsOpen ? 'xplat-chevron-down' : 'xplat-chevron-right'}
                  variant="ghost"
                  size="sm"
                  accessibilityState={{ expanded: diagnosticsOpen }}
                  onPress={() => setDiagnosticsOpen(!diagnosticsOpen)}
                />
                @if (diagnosticsOpen) {
                  <VStack>
                    @if (!backends.length) {
                      <Text className="dt-empty">
                        No engine backends connected.
                      </Text>
                    }
                    @for (const backend of backends; key `${backend.channel}:${backend.targetId}`) {
                      <HStack className="dt-row">
                        <Text className="dt-name">{backend.channel}</Text>
                        <Text className="dt-meta">{backend.targetId}</Text>
                      </HStack>
                    }
                  </VStack>
                }
              </>
            } @else if (tab === 'elements') {
              @if (selectedElement) {
                <VStack className="dt-outcome" corners={6}>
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
                  To see an element’s tag, ID, classes, and path on the page,
                  Alt+Shift-click it in your running web app. You can also press
                  Alt+Shift+I, then click.
                </Text>
              }
            } @else if (tab === 'actions') {
              <>
                @if (actionSession !== null) {
                  <Button
                    className="dt-diagnostics"
                    label="Show all actions"
                    size="sm"
                    variant="ghost"
                    onPress={() => setActionSession(null)}
                  />
                }
                @if (!withActions.length) {
                  <Text className="dt-empty">
                    {actionSession === null
                      ? 'No session declares dev actions.'
                      : 'No dev actions are available in this app instance.'}
                  </Text>
                }
                @for (const session of withActions; key session.sessionId) {
                  const platform = devtoolsPlatform(session.platform)
                  const duplicate = withActions.some(
                    (other) =>
                      other !== session && other.platform === session.platform,
                  )

                  const target = `${platform?.label ?? session.platform}${duplicate ? ` · ${session.sessionId.slice(0, 8)}` : ''}`

                  <VStack className="dt-action-group">
                    <HStack className="dt-action-heading">
                      @if (platform) {
                        <Icon name={platform.icon} size={16} />
                      }
                      <Text>{target}</Text>
                    </HStack>
                    @for (const action of session.actions ?? []; key action.id) {
                      <ActionRow
                        {action}
                        {target}
                        available={
                          connState === 'live' && session.state === 'ready'
                        }
                        run={runs.get(
                          actionRunKey(session.sessionId, action.id),
                        )}
                        onRun={(input) =>
                          model.current.invoke(session, action.id, input)
                        }
                      />
                    }
                  </VStack>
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
                      rows={logRows.current}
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
              corners={{ radius: 18, curve: 'arc' }}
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
