/** @jsxImportSource @octane-xplat/jsx */
// Shared devtools panel shell — Sessions/Actions/Logs tabs driven by a
// connectDevtools session. The web build wraps this in a server picker; the
// macOS app mounts one App per discovered record (the window is the picker).
import './styles'
import { useCallback, useEffect, useLazyRef, useMemo, useRef, useState } from 'octane'
import { useStore } from '@octane-xplat/ui/data'
import {
  Spinner,
  Button,
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  OverflowList,
  HStack,
  Icon,
  IconButton,
  isNative,
  Tooltip,
  Pressable,
  ScrollableArea,
  Text,
  TextInput,
  TabList,
  Tab,
  useTheme,
  VStack,
  View,
  type ScrollableAreaHandle,
  type TextInputHandle,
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

import { PanelModel, type LogRecord } from './model'
import { scopePanelConnection, selectPanelSession } from './session.ts'
import { Actions } from './Actions.tsrx'
import { ProjectBar, type ProjectBarProps } from './ProjectBar.tsrx'
import type { RegisterDevtoolsCommand } from './props.ts'

import {
  resolveDevtoolsPanelPlugins,
  type DevtoolsPanelPlugin,
  type DevtoolsInspection,
} from './plugin.ts'

export interface DevtoolsPanelProps {
  /** The dev-server discovery record this panel connects to. */
  record: DevtoolsServerRecord
  /** Socket factory override — macOS passes nwDevSocket (no host WebSocket). */
  socket?: (url: string) => DevSocket | undefined
  /** Panel plugins. Tweaks and Styles precede the built-in tabs when installed. */
  plugins?: readonly DevtoolsPanelPlugin[]
  /** Tab to show on mount. Defaults to the first tab when omitted or unknown. */
  initialTab?: string
  /** Host project actions and session selection in the same header. */
  projectBar?: Omit<ProjectBarProps, 'titleContent'>
  onPresent?: () => void
  onReconnect?: () => void | Promise<void>
  /** Optional host menu registration for commands the panel can currently run. */
  registerCommand?: RegisterDevtoolsCommand
}

const TABS = [
  { id: 'actions', label: 'Actions', icon: 'devtools-bolt' },
  { id: 'logs', label: 'Logs', icon: 'devtools-terminal-2' },
  { id: 'sessions', label: 'Sessions', icon: 'devtools-devices' },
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

function sessionPlatformIconName(platform: string) {
  return devtoolsPlatform(platform)?.icon ?? 'devtools-devices'
}

function SessionPlatformIcon(props: { platform: string; size: number }) @{
  const { mode } = useTheme()
  // AppKit renders the SVG as an image, so it needs its tint before CSS applies.
  const nativeTint = mode === 'dark' ? '#ffffff' : '#1a1a1a'
  <Icon
    name={sessionPlatformIconName(props.platform)}
    className="dt-session-platform-icon"
    color={isNative ? nativeTint : undefined}
    size={props.size}
  />
}

function SessionRow(props: { session: SessionSnapshot; showInstance: boolean }) @{
  const { token } = useTheme()
  const session = props.session
  const platform = devtoolsPlatform(session.platform)
  const pending = session.state === 'starting' || session.state === 'connecting'
  const status = pending
    ? 'Waiting for app to connect'
    : session.state === 'disconnected'
      ? 'App disconnected'
      : 'App session unavailable'

  <HStack className="dt-row">
    <VStack className="dt-session-name">
      <Text maxLines={1}>{session.appLabel || session.targetId}</Text>
      @if (props.showInstance) {
        <Text className="dt-meta">{session.sessionId.slice(0, 8)}</Text>
      }
    </VStack>
    <HStack className="dt-platform">
      <SessionPlatformIcon platform={session.platform} size={15} />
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
    </HStack>
  </HStack>
}

function SessionPicker(props: {
  sessions: readonly SessionSnapshot[]
  selected?: SessionSnapshot
  onSelect: (id: string) => void
}) @{
  const [open, setOpen] = useState(false)
  const onlySession = props.sessions.length === 1 ? props.selected : undefined
  useEffect(() => {
    if (onlySession) setOpen(false)
  }, [onlySession?.sessionId])
  const label = (session: SessionSnapshot) => {
    const app = session.appLabel || session.targetId
    const icon = sessionPlatformIconName(session.platform)
    const duplicate = props.sessions.some(
      (other) =>
        other !== session &&
        sessionPlatformIconName(other.platform) === icon &&
        (other.appLabel || other.targetId) === app,
    )

    return duplicate ? `${app} · ${session.sessionId.slice(0, 8)}` : app
  }
  const selectedLabel = props.selected ? label(props.selected) : undefined
  const selectedPlatform = props.selected?.platform
  const platformName =
    selectedPlatform && (devtoolsPlatform(selectedPlatform)?.label ?? selectedPlatform)
  const accessibleLabel =
    selectedLabel && platformName ? `${selectedLabel}, ${platformName}` : selectedLabel
  const platformIcon = @if (props.selected) {
    <SessionPlatformIcon platform={props.selected.platform} size={14} />
  }

  @if (onlySession) {
    <HStack className="dt-session-heading">
      {platformIcon}
      <Text className="dt-project-name" maxLines={1} accessibilityLabel={accessibleLabel}>
        {selectedLabel}
      </Text>
    </HStack>
  } @else {
    <DropdownMenu
      button={{
        label: selectedLabel ?? 'Choose a session',
        accessibilityLabel: accessibleLabel ? `App session: ${accessibleLabel}` : 'App session',
        icon: platformIcon,
        className: ['dt-session-trigger', open && 'dt-session-trigger--open'],
        variant: 'ghost',
        size: 'sm',
      }}
      isOpen={open}
      onOpenChange={setOpen}
      alignment="start"
      label="App session"
      menuClassName="dt-compact-menu dt-session-menu"
      menuWidth={260}
    >
      <DropdownMenuRadioGroup
        label="Sessions"
        value={props.selected?.sessionId}
        onValueChange={props.onSelect}
      >
        @for (const session of props.sessions; key session.sessionId) {
          <DropdownMenuRadioItem
            id={session.sessionId}
            value={session.sessionId}
            label={label(session)}
            endContent={<SessionPlatformIcon platform={session.platform} size={14} />}
          />
        }
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  }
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
  const [sessionId, setSessionId] = useState<string | null>(null)
  const selectedSessionRef = useRef<string | null>(null)
  const [inspection, setInspection] = useState<
    { sessionId: string; value: DevtoolsInspection } | undefined
  >(undefined)
  const [retry, setRetry] = useState(0)
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false)

  const scrollRef = useRef<ScrollableAreaHandle | null>(null)
  const logSearch = useRef<TextInputHandle | null>(null)
  const focusLogSearchOnMount = useRef(false)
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
  selectedSessionRef.current = sessionId

  useEffect(() => {
    followLogs.current = false
    pendingLogAnchor.current = undefined
    pausedLogAnchor.current = undefined
    selectedSessionRef.current = null
    setSessionId(null)
    setInspection(undefined)
    model.current.connect(
      props.record,
      props.socket,
      (shortcut) => {
        const destination = shortcut.tab === 'elements' ? 'styles' : shortcut.tab

        if (!tabs.some((item) => item.id === destination)) {
          return
        }

        const session = selectPanelSession(
          model.current.sessions$.getSnapshot(),
          shortcut.tab === 'managed-dev' ? shortcut.session : selectedSessionRef.current,
        )
        if (session?.sessionId !== shortcut.session) {
          props.onPresent?.()
          return
        }

        if (visibleTab.current === 'logs') {
          const viewport = scrollRef.current?.native

          pausedLogAnchor.current = isLogViewportAtEnd(viewport)
            ? undefined
            : readLogAnchor(viewport, logRows.current)
        }

        if (shortcut.tab === 'managed-dev') {
          selectedSessionRef.current = session.sessionId
          setSessionId(session.sessionId)
        }
        setTab(destination)
        if (shortcut.tab === 'elements') {
          setInspection({
            sessionId: session.sessionId,
            value: { targetId: session.targetId, element: shortcut.element },
          })
        }

        props.onPresent?.()
      },
      props.onPresent
        ? tabs.map((item) => (item.id === 'styles' ? 'elements' : item.id))
        : undefined,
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
  const readySessions =
    connState === 'live' ? sessions.filter((item) => item.state === 'ready') : []
  const session = selectPanelSession(readySessions, sessionId)
  const needsSession = readySessions.length > 0 && !session
  const registerCommand = props.registerCommand
  const registerSave = useMemo(
    () => registerCommand && ((save: () => void) => registerCommand('save', save)),
    [registerCommand],
  )

  useEffect(() => {
    if (!needsSession) {
      return registerCommand?.('find', () => {
        if (visibleTab.current === 'logs') {
          logSearch.current?.focus()
        } else {
          focusLogSearchOnMount.current = true
          setTab('logs')
        }
      })
    }
  }, [needsSession, registerCommand])

  useEffect(() => {
    if (tab === 'logs' && focusLogSearchOnMount.current && logSearch.current) {
      focusLogSearchOnMount.current = false
      logSearch.current.focus()
    }
  }, [tab, needsSession])

  const connection = model.current.connection
  const sessionTarget = session?.targetId
  const activeSessionId = session?.sessionId
  useEffect(() => {
    if (activeSessionId && sessionId === null) {
      setSessionId((selected) => selected ?? activeSessionId)
    }
  }, [activeSessionId, sessionId])
  const pluginConnection = useMemo(
    () =>
      connection && activeSessionId && sessionTarget
        ? scopePanelConnection(connection, activeSessionId, sessionTarget)
        : undefined,
    [connection, activeSessionId, sessionTarget],
  )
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
    if (tab === 'logs' && !needsSession) {
      const viewport = scrollRef.current?.native
      const stopWatching = observeLogViewport(viewport, updateLogEnd)
      const stopCopy = bindLogCopy(viewport, () => copyableLogs.current)

      return () => {
        stopWatching()
        stopCopy()
      }
    }
  }, [tab, needsSession])

  useEffect(() => {
    const enteringLogs = tab === 'logs' && previousTab.current !== 'logs'

    previousTab.current = tab

    if (tab === 'logs' && !needsSession) {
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
  }, [logs, tab, query, needsSession])

  const pluginTab = plugins.current.find((plugin) => plugin.id === tab)

  const selectTab = (next: string) => {
    if (tab === 'logs' && next !== tab) {
      const viewport = scrollRef.current?.native

      pausedLogAnchor.current =
        !query && isLogViewportAtEnd(viewport)
          ? undefined
          : readLogAnchor(viewport, logRows.current)
    }

    setTab(next)
  }

  const showSessionControl =
    readySessions.length > 0 &&
    (props.projectBar !== undefined || needsSession || readySessions.length > 1)
  const sessionControl = @if (showSessionControl) {
    <SessionPicker sessions={readySessions} selected={session} onSelect={setSessionId} />
  }

  <VStack className="dt-root">
    @if (props.projectBar) {
      <ProjectBar
        {...props.projectBar}
        titleContent={showSessionControl ? sessionControl : undefined}
      />
    } @else if (showSessionControl) {
      <HStack className="dt-toolbar">{sessionControl}</HStack>
    }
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
    @if (!needsSession) {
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
              menuClassName="dt-tab-overflow-menu dt-compact-menu"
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
    }
    @if (needsSession) {
      <Text className="dt-empty">Choose an app session to open its DevTools.</Text>
    } @else if (pluginTab) {
      // Plugin tabs own their own scrolling — no dt-main ScrollableArea.
      <VStack
        className="dt-plugin-host"
        id={`dt-panel-${tab}`}
        web={{ role: 'tabpanel', 'aria-label': tabs.find((item) => item.id === tab)?.label }}
      >
        @if (pluginConnection && session) {
          // Switch sessions by replacing the plugin and its subscriptions.
          <pluginTab.Panel
            key={`${connectionVersion}:${session.sessionId}`}
            connection={pluginConnection}
            state={connState}
            registerSave={registerSave}
            inspection={
              tab === 'styles' && inspection?.sessionId === session.sessionId
                ? inspection.value
                : undefined
            }
          />
        } @else if (connState === 'live') {
          <Text className="dt-empty">No app sessions connected.</Text>
        }
      </VStack>
    } @else if (tab === 'actions') {
      <VStack
        className="dt-viewport"
        id="dt-panel-actions"
        web={{ role: 'tabpanel', 'aria-label': 'Actions' }}
      >
        <Actions
          key={`${connectionVersion}:${activeSessionId ?? ''}:${session?.registryRevision ?? ''}`}
          {session}
          {runs}
          invoke={(id, input) => {
            if (session) {
              model.current.invoke(session, id, input)
            }
          }}
        />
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
                ref={logSearch}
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
