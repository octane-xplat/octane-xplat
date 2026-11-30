/** @jsxImportSource @octane-xplat/jsx */
// Tweaks devtools panel — the UI of the retired standalone tweaks desktop app
// ported onto the plugin API: transport is the App's devtools connection, and
// the server picker is a tweaks-backend target selector (the hub already
// scopes the panel to one dev server). Keep-on-top moved to the devtools
// desktop Shell header.
import { useEffect, useLazyRef, useRef, useState } from 'octane'
import type { CSSProperties } from 'octane/jsx-runtime'
import {
  HStack,
  Popover,
  Pressable,
  ScrollableArea,
  Selector,
  Slider,
  Text,
  TextInput,
  Tooltip,
  useTheme,
  View,
  VStack,
  type TextInputHandle,
  type ScrollableAreaHandle,
} from '@octane-xplat/ui'

import { Icon, type IconifyIcon } from '@octane-xplat/icons'
import { useStore } from '@octane-xplat/ui/data'
import type {
  DevtoolsInspection,
  DevtoolsPanelPluginProps,
  SelectedElement,
} from '@octane-xplat/devtools/panel'

import type { EditorScope, PanelEntry, PanelStyleEntry, TweakInput } from '../protocol.ts'
import { displayValue, HEX_COLOR_RE, TweaksPanelModel } from './model'

import { usePanelContent } from './use-panel-content'
import { EditorInputFrame } from './EditorInputFrame.tsrx'
import { steppedNumber } from './numeric-input'
import { Icon as RegisteredIcon } from '@octane-xplat/ui'
import {
  DevtoolsSwitch,
  devtoolsPlatform,
  observePanelViewport,
  panelScrollOffset,
} from '@octane-xplat/devtools/panel'

import * as tabler from './icons'
import './styles'

const FRAMEWORK_GROUP = 'Framework'

interface EditorViewState {
  targetId: string | null
  query: string
  pickFilter: string[] | null
  offset: number
  collapsed: Set<string>
  element: SelectedElement | null
  lastInspection?: DevtoolsInspection
}

const editorViews = new WeakMap<
  DevtoolsPanelPluginProps['connection'],
  Map<EditorScope, EditorViewState>
>()

function editorView(
  connection: DevtoolsPanelPluginProps['connection'],
  scope: EditorScope,
): EditorViewState {
  let scopes = editorViews.get(connection)

  if (!scopes) {
    scopes = new Map()
    editorViews.set(connection, scopes)
  }

  let view = scopes.get(scope)

  if (!view) {
    view = {
      targetId: null,
      query: '',
      pickFilter: null,
      offset: 0,
      collapsed: new Set(),
      element: null,
    }

    scopes.set(scope, view)
  }

  return view
}

interface WebKeyEvent {
  key: string
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  preventDefault(): void
}

// Pressable preserves toggle/disclosure accessibility state on both hosts.
// The shared tooltip supplies AppKit pointer hints as well as web focus hints.
function Action(props: {
  id?: string
  label: string
  icon?: IconifyIcon
  iconOnly?: boolean
  active?: boolean
  expanded?: boolean
  disabled?: boolean
  primary?: boolean
  className?: string
  anchor?: { current: any }
  onPress: () => void
}) @{
  const { token } = useTheme()

  return (
    <Tooltip
      className={['panel-action', props.iconOnly && 'panel-action--icon', props.className]}
      content={<Text>{props.label}</Text>}
      trigger={
        <Pressable
          id={props.id}
          corners={6}
          ref={props.anchor}
          disabled={props.disabled}
          className={[
            'panel-button',
            props.active && 'panel-button--active',
            props.primary && 'panel-button--primary',
            props.disabled && 'panel-button--disabled',
          ]}
          accessibilityLabel={props.label}
          accessibilityState={{
            pressed: props.active,
            expanded: props.expanded,
            disabled: props.disabled,
          }}
          onPress={props.onPress}
        >
          <HStack className="panel-button-content">
            {props.icon ? (
              <Icon
                icon={props.icon}
                size={16}
                color={
                  props.primary
                    ? token('--color-background-surface')
                    : props.disabled
                      ? token('--color-icon-disabled')
                      : props.active
                        ? token('--color-text-accent')
                        : token('--color-icon-secondary')
                }
              />
            ) : null}
            {!props.iconOnly ? <Text className="panel-button-label">{props.label}</Text> : null}
          </HStack>
        </Pressable>
      }
    />
  )
}

function TweakNumberField(props: {
  input: Extract<TweakInput, { type: 'number' }>
  value: number
  label: string
  disabled: boolean
  compact: boolean
  onValueChange: (value: number) => void
}) @{
  const [draft, setDraft] = useState<string | null>(null)
  const { min, max, step } = props.input
  const parse = (text: string) => {
    const value = text.trim() === '' ? NaN : Number(text)

    return Number.isFinite(value) ? value : undefined
  }

  const clamp = (value: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, value))

  const finish = () => {
    if (draft !== null) {
      const value = parse(draft)

      if (value !== undefined) {
        props.onValueChange(clamp(value))
      }

      setDraft(null)
    }
  }

  <EditorInputFrame
    className={['panel-input-frame', props.compact && 'panel-number-exact']}
    onKeyDown={(event) => {
      if (props.disabled) {
        return
      }

      const current = draft === null ? props.value : (parse(draft) ?? props.value)
      const next = steppedNumber(event, current, step)

      if (next !== undefined) {
        event.preventDefault()
        setDraft(null)
        props.onValueChange(clamp(next))
      }
    }}
  >
    <TextInput
      className="panel-field panel-number-field"
      size="sm"
      keyboardType="decimal"
      value={draft ?? String(props.value)}
      accessibilityLabel={props.label}
      isDisabled={props.disabled}
      web={{ min, max, step: step ?? 1 }}
      onChange={(text) => {
        const value = parse(text)

        if (value === undefined || value !== clamp(value)) {
          setDraft(text)
          return
        }

        setDraft(null)
        props.onValueChange(value)
      }}
      onBlur={finish}
      onSubmit={finish}
    />
  </EditorInputFrame>
}

function TweakRow(props: {
  model: TweaksPanelModel
  entry: PanelEntry
  disabled: boolean
}) @{
  useStore(props.model.tick$)

  const model = props.model
  const e = props.entry
  const current = displayValue(e)
  const [invalidColor, setInvalidColor] = useState<string | null>(null)
  const shown = invalidColor ?? String(current)
  const validColor = e.input.type !== 'color' || HEX_COLOR_RE.test(shown)
  const numeric = e.input.type === 'number' ? e.input : null
  const slider = numeric?.min !== undefined && numeric.max !== undefined

  return (
    <VStack id={`row-${e.id}`} className={['panel-entry', e.dirty && 'panel-entry-dirty']}>
      <HStack className="panel-row">
        <Text className="panel-property-name" maxLines={1}>
          {e.name}
        </Text>
        <HStack id={`control-${e.id}`} className="panel-control">
          @if (numeric) {
            <>
              @if (slider) {
                <Slider
                  className="panel-slider"
                  size="sm"
                  label={e.name}
                  isLabelHidden
                  value={Number(current)}
                  min={numeric.min}
                  max={numeric.max}
                  step={numeric.step}
                  disabled={props.disabled}
                  onValueChange={(v: number | [number, number]) => {
                    if (typeof v === 'number') {
                      model.set(e.id, v)
                    }
                  }}
                />
              }
              <TweakNumberField
                input={numeric}
                value={Number(current)}
                label={slider ? `${e.name} value` : e.name}
                disabled={props.disabled}
                compact={slider}
                onValueChange={(value) => model.set(e.id, value)}
              />
            </>
          } @else if (e.input.type === 'boolean') {
            <DevtoolsSwitch
              value={Boolean(current)}
              onChange={(v: boolean) => model.set(e.id, v)}
              isDisabled={props.disabled}
              accessibilityLabel={e.name}
            />
          } @else if (e.input.type === 'select') {
            <HStack className="panel-input-frame">
              <Selector
                className="panel-field"
                size="sm"
                value={String(current)}
                options={e.input.options.map((v) => ({ value: String(v) }))}
                isDisabled={props.disabled}
                label={e.name}
                isLabelHidden
                onValueChange={(v: string | null) => {
                  // Select presents strings, but numeric options stay numbers on the wire.
                  if (e.input.type !== 'select' || v === null) {
                    return
                  }

                  const option = e.input.options.find((o) => String(o) === v)

                  if (option !== undefined) {
                    model.set(e.id, option)
                  }
                }}
              />
            </HStack>
          } @else {
            <HStack
              className={['panel-input-frame', !validColor && 'panel-input-frame--invalid']}
            >
              @if (e.input.type === 'color') {
                <View
                  id={`swatch-${e.id}`}
                  corners={3}
                  className="panel-color-swatch"
                  style={{ backgroundColor: validColor ? shown : 'transparent' }}
                />
              }
              <TextInput
                className={['panel-field', e.input.type === 'color' && 'panel-code']}
                size="sm"
                value={shown}
                isDisabled={props.disabled}
                accessibilityLabel={e.name}
                onChange={(v: string) => {
                  setInvalidColor(
                    e.input.type === 'color' && !HEX_COLOR_RE.test(v) ? v : null,
                  )

                  model.set(e.id, v)
                }}
              />
            </HStack>
          }
        </HStack>
        {e.dirty ? (
          <Action
            id={`revert-${e.id}`}
            label={`Revert ${e.name}`}
            icon={tabler.revert}
            iconOnly
            disabled={props.disabled}
            onPress={() => {
              setInvalidColor(null)
              model.revert(e.id)
            }}
          />
        ) : (
          <View className="panel-action-slot" />
        )}
      </HStack>
      {!validColor ? <Text className="panel-error">invalid hex</Text> : null}
      {!e.writable ? (
        <Text className="panel-note">Live only — {e.reason ?? 'not a literal'}</Text>
      ) : null}
    </VStack>
  )
}

function TweakGroup(props: {
  model: TweaksPanelModel
  group: string
  view: EditorViewState
  entries: PanelEntry[]
  showTarget: boolean
  disabled: boolean
  motionSessionId?: string
  motionRate?: number
}) @{
  const [open, setOpen] = useState(() => !props.view.collapsed.has(props.group))
  const dirty = props.entries.filter((e) => e.dirty).length

  return (
    <VStack className="panel-tweak-group">
      <HStack className="panel-section-heading">
        <Action
          label={props.group}
          icon={open ? tabler.chevronDown : tabler.chevronRight}
          expanded={open}
          className="panel-disclosure"
          onPress={() => {
            if (open) {
              props.view.collapsed.add(props.group)
            } else {
              props.view.collapsed.delete(props.group)
            }

            setOpen(!open)
          }}
        />
        @if (!open && dirty) {
          <Text className="panel-note">{`${dirty} modified`}</Text>
        }
        @if (props.showTarget) {
          <PanelTarget model={props.model} />
        }
      </HStack>
      @if (open) {
        <>
          @if (props.motionSessionId) {
            const sessionId = props.motionSessionId

            <VStack className="panel-entry">
              <HStack className="panel-row">
                <Text className="panel-property-name" maxLines={1}>
                  Slow animations
                </Text>
                <HStack className="panel-control">
                  <DevtoolsSwitch
                    accessibilityLabel="Slow animations"
                    value={props.motionRate !== undefined && props.motionRate < 1}
                    isDisabled={props.motionRate === undefined}
                    onChange={(slow) =>
                      props.model.requestMotionRate(sessionId, slow ? 0.25 : 1)
                    }
                  />
                </HStack>
                <View className="panel-action-slot" />
              </HStack>
            </VStack>
          }
          {props.entries.map((entry) => (
            <TweakRow
              key={entry.id}
              model={props.model}
              entry={entry}
              disabled={props.disabled}
            />
          ))}
        </>
      }
    </VStack>
  )
}

// A small set of literal defaults, augmented by names already mounted in the
// app. Unknown/custom names remain available; no Panda token schema is assumed.
const PROPERTY_DEFAULTS: Record<string, string> = {
  alignItems: 'center',
  backgroundColor: 'transparent',
  borderColor: '#000000',
  borderRadius: '0',
  borderWidth: '0',
  color: '#000000',
  display: 'flex',
  flexDirection: 'column',
  flexGrow: '1',
  flexShrink: '1',
  fontSize: '16px',
  fontWeight: '400',
  gap: '0',
  height: 'auto',
  justifyContent: 'center',
  lineHeight: '20px',
  margin: '0',
  marginBottom: '0',
  marginLeft: '0',
  marginRight: '0',
  marginTop: '0',
  maxWidth: 'none',
  minHeight: '0',
  opacity: '1',
  overflow: 'hidden',
  padding: '0',
  paddingBottom: '0',
  paddingLeft: '0',
  paddingRight: '0',
  paddingTop: '0',
  width: 'auto',
}

function AddProperty(props: {
  model: TweaksPanelModel
  site: PanelStyleEntry
  disabled: boolean
  onAdded: (path: string) => void
}) @{
  const anchor = useRef<any>(null)
  const finalFocus = useRef<any>(null)
  const [open, setOpen] = useState(false)

  return (
    <>
      <Action
        id={`style-add-${props.site.id}`}
        label="Add property"
        className="panel-style-add"
        icon={tabler.plus}
        anchor={anchor}
        disabled={props.disabled}
        expanded={open}
        onPress={() => {
          finalFocus.current = anchor.current
          setOpen(!open)
        }}
      />
      {open ? (
        <Popover
          anchor={anchor}
          open
          placement="bottom"
          onDismiss={() => setOpen(false)}
          finalFocusRef={finalFocus}
          className="panel-property-popover"
        >
          <PropertyChooser
            model={props.model}
            site={props.site}
            disabled={props.disabled}
            onChoose={(name, value) => {
              if (props.model.styleAdd(props.site, name, value)) {
                // Successful selection hands focus to the new row rather
                // than restoring the add button when the picker closes.
                finalFocus.current = { focus: () => props.onAdded(name) }
                props.onAdded(name)
                setOpen(false)
              }
            }}
          />
        </Popover>
      ) : null}
    </>
  )
}

function PropertyChooser(props: {
  model: TweaksPanelModel
  site: PanelStyleEntry
  disabled: boolean
  onChoose: (name: string, value: string) => void
}) @{
  const input = useRef<TextInputHandle | null>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [custom, setCustom] = useState<string | null>(null)
  const [customValue, setCustomValue] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), 0)

    return () => clearTimeout(timer)
  }, [])

  const model = props.model
  const defaults = { ...PROPERTY_DEFAULTS }

  for (const site of model.styles) {
    for (const prop of site.properties) {
      if (prop.value !== null && model.styleAddNameValid(props.site, prop.path.join('.'))) {
        defaults[prop.path.join('.')] ??= String(prop.value)
      }
    }
  }

  const existing = new Set([
    ...props.site.properties.map((p) => p.path.join('.')),
    ...model.styleAddedPaths(props.site),
  ])

  const names = Object.keys(defaults)
    .filter((n) => !existing.has(n) && n.toLowerCase().includes(query.trim().toLowerCase()))
    .sort()

  const typed = query.trim()
  const canCreate =
    typed &&
    !existing.has(typed) &&
    model.styleAddNameValid(props.site, typed) &&
    !names.includes(typed)

  const options = [...names, ...(canCreate ? [typed] : [])]
  const choose = (name: string) => {
    if (props.disabled) {
      return
    }

    if (Object.hasOwn(defaults, name)) {
      props.onChoose(name, defaults[name])
    } else {
      setCustom(name)
      setCustomValue('')
    }
  }

  return (
    <VStack className="panel-property-menu">
      <TextInput
        ref={input}
        id={`style-add-search-${props.site.id}`}
        className="panel-field"
        value={query}
        placeholder="Filter properties…"
        accessibilityLabel="Find a property to add"
        isDisabled={props.disabled}
        onChange={(v: string) => {
          setQuery(v)
          setActive(0)
          setCustom(null)
        }}
        onSubmit={() => {
          if (options[active]) {
            choose(options[active])
          }
        }}
        web={{
          role: 'combobox',
          'aria-expanded': true,
          'aria-controls': 'property-options',
          'aria-activedescendant': options[active] ? `property-option-${active}` : undefined,
          onkeydown: (event: WebKeyEvent) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              setActive(
                Math.max(
                  0,
                  Math.min(options.length - 1, active + (event.key === 'ArrowDown' ? 1 : -1)),
                ),
              )
            }
          },
        }}
      />
      {custom ? (
        <VStack className="panel-custom-property">
          <Text className="panel-code">{custom}</Text>
          <TextInput
            id={`style-add-value-${props.site.id}`}
            className="panel-field"
            accessibilityLabel={`Value for ${custom}`}
            placeholder="Value"
            value={customValue}
            isDisabled={props.disabled}
            onChange={setCustomValue}
            onSubmit={() => {
              if (customValue.trim()) {
                props.onChoose(custom, customValue)
              }
            }}
          />
          <Action
            label={`Add ${custom}`}
            icon={tabler.plus}
            disabled={props.disabled || !customValue.trim()}
            onPress={() => props.onChoose(custom, customValue)}
          />
        </VStack>
      ) : (
        <ScrollableArea className="panel-property-options">
          <VStack id="property-options" web={{ role: 'listbox' }}>
            {options.length === 0 ? (
              <Text className="panel-note">
                {existing.has(typed) ? 'Property already exists.' : 'No matching properties.'}
              </Text>
            ) : (
              options.map((name, i) => (
                <Pressable
                  key={name}
                  id={`property-option-${i}`}
                  corners={4}
                  className={[
                    'panel-property-option',
                    i === active && 'panel-property-option--active',
                  ]}
                  disabled={props.disabled}
                  web={{ role: 'option' }}
                  accessibilityLabel={Object.hasOwn(defaults, name) ? name : `Add ${name}…`}
                  accessibilityState={{ selected: i === active }}
                  onPress={() => choose(name)}
                >
                  <HStack className="panel-option-content">
                    <Text className="panel-code">{name}</Text>
                    <Text className="panel-note">
                      {Object.hasOwn(defaults, name) ? defaults[name] : 'Custom…'}
                    </Text>
                  </HStack>
                </Pressable>
              ))
            )}
          </VStack>
        </ScrollableArea>
      )}
    </VStack>
  )
}

function StylePropRow(props: {
  model: TweaksPanelModel
  site: PanelStyleEntry
  path: string[]
  disabled: boolean
  focus: boolean
  bind: (key: string, input: TextInputHandle | null) => void
}) @{
  const input = useRef<TextInputHandle | null>(null)
  const model = props.model
  const site = props.site
  const key = props.path.join('.')
  const prop = site.properties.find((p) => p.path.join('.') === key)
  const added = !prop
  const value = model.stylePropValue(site, props.path)
  const deleted = model.stylePropDeleted(site, props.path)
  const dynamic = !!prop && !prop.editable
  const changed = key in site.draft.set && (added || site.draft.set[key] !== prop?.value)
  const editable = site.writable && !props.disabled && !dynamic && !deleted

  useEffect(() => {
    const timer = setTimeout(() => props.bind(`${site.id}:${key}`, input.current), 0)

    return () => {
      clearTimeout(timer)
      props.bind(`${site.id}:${key}`, null)
    }
  }, [])

  useEffect(() => {
    if (props.focus) {
      // Wait for the picker to close and the new field handle to mount.
      const timer = setTimeout(() => {
        if (input.current) {
          input.current.focus()
        }
      }, 0)

      return () => clearTimeout(timer)
    }
  }, [props.focus])

  return (
    <HStack
      className={['panel-row', 'panel-style-property', (changed || deleted) && 'panel-entry-dirty']}
    >
      <Text
        id={`style-path-${site.id}-${key}`}
        className={['panel-property-name', deleted && 'panel-property-name--deleted']}
        maxLines={1}
      >
        {key}
      </Text>
      <HStack className="panel-control">
        <EditorInputFrame
          className={['panel-input-frame', !editable && 'panel-input-frame--disabled']}
          onKeyDown={(event) => {
            if (!editable || typeof value !== 'number') {
              return
            }

            const next = steppedNumber(event, value)

            if (next !== undefined) {
              event.preventDefault()
              model.styleSet(site.id, props.path, String(next))
            }
          }}
        >
          <TextInput
            ref={input}
            id={`style-input-${site.id}-${key}`}
            className="panel-field panel-code"
            size="sm"
            value={dynamic ? 'dynamic' : value == null ? '' : String(value)}
            isDisabled={!editable}
            accessibilityLabel={`${key}${dynamic ? ' (dynamic, read only)' : deleted ? ' (deleted)' : added ? ' (added)' : ''}`}
            onChange={(v: string) => model.styleSet(site.id, props.path, v)}
            web={{
              onkeydown: (event: WebKeyEvent) => {
                if (editable && (event.metaKey || event.ctrlKey) && event.key === 'Backspace') {
                  event.preventDefault()
                  model.styleDelete(site.id, props.path)
                }
              },
            }}
          />
        </EditorInputFrame>
      </HStack>
      {dynamic || !site.writable ? (
        <View className="panel-action-slot" />
      ) : deleted || changed ? (
        <Action
          id={`style-undo-${site.id}-${key}`}
          label={`Restore ${key}`}
          icon={tabler.revert}
          iconOnly
          disabled={props.disabled}
          onPress={() => model.styleRestore(site.id, props.path)}
        />
      ) : (
        <Action
          id={`style-delete-${site.id}-${key}`}
          label={`Delete ${key}`}
          icon={tabler.trash}
          iconOnly
          disabled={props.disabled}
          onPress={() => model.styleDelete(site.id, props.path)}
        />
      )}
    </HStack>
  )
}

function StyleSite(props: {
  model: TweaksPanelModel
  site: PanelStyleEntry
  query: string
  showFile: boolean
  view: EditorViewState
  disabled: boolean
  bind: (key: string, input: TextInputHandle | null) => void
}) @{
  const [open, setOpen] = useState(() => !props.view.collapsed.has(props.site.id))
  const [focusPath, setFocusPath] = useState<string | null>(null)
  const model = props.model
  const site = props.site
  const paths = [
    ...site.properties.map((p) => p.path),
    ...model.styleAddedPaths(site).map((p) => p.split('.')),
  ]

  const visible = paths.filter((p) =>
    p.join('.').toLowerCase().includes(props.query.trim().toLowerCase()),
  )

  // Filtering reveals matches without overwriting the user's disclosure choice.
  const expanded = open || !!props.query.trim()

  return (
    <VStack id={`stylesite-${site.id}`} className="panel-style-site">
      <HStack className="panel-section-heading">
        <Action
          id={`style-toggle-${site.id}`}
          label={site.label}
          icon={expanded ? tabler.chevronDown : tabler.chevronRight}
          expanded={expanded}
          className="panel-disclosure"
          onPress={() => {
            if (expanded) {
              props.view.collapsed.add(site.id)
            } else {
              props.view.collapsed.delete(site.id)
            }

            setOpen(!expanded)
          }}
        />

        {site.dirty ? (
          <Action
            id={`style-revert-${site.id}`}
            label={`Revert ${site.label}`}
            icon={tabler.revert}
            iconOnly
            disabled={props.disabled}
            onPress={() => model.revert(site.id)}
          />
        ) : null}
      </HStack>
      <Text
        className="panel-source"
        maxLines={1}
      >{`${site.kind === 'inline' ? 'Inline' : 'Bamboo'} · ${props.showFile ? `${site.file}:${site.line}` : `line ${site.line}`}`}</Text>
      {expanded ? (
        <>
          {site.preview === 'unavailable' ? (
            <Text className="panel-note">Preview unavailable</Text>
          ) : null}
          {!site.writable ? <Text className="panel-note">{site.reason ?? 'Read only'}</Text> : null}
          {visible.map((path) => (
            <StylePropRow
              key={path.join('.')}
              model={props.model}
              site={site}
              path={path}
              disabled={props.disabled}
              focus={focusPath === path.join('.')}
              bind={props.bind}
            />
          ))}
          {visible.length === 0 && props.query.trim() ? (
            <Text className="panel-note">No matching properties.</Text>
          ) : null}
          {site.writable ? (
            <AddProperty
              model={props.model}
              site={site}
              disabled={props.disabled}
              onAdded={setFocusPath}
            />
          ) : null}
        </>
      ) : null}
    </VStack>
  )
}

function PanelTarget(props: { model: TweaksPanelModel }) @{
  useStore(props.model.tick$)

  const model = props.model
  const backend = model.backends[0]

  if (!backend) {
    return null
  }

  const target = devtoolsPlatform(model.sessions[0]?.platform ?? '')

  <HStack className="panel-target">
    @if (target) {
      <RegisteredIcon name={target.icon} size={12} />
    }
    <Text className="panel-note" maxLines={1}>
      {target?.label ?? backend.targetId}
    </Text>
  </HStack>
}

function PanelHeader(props: { model: TweaksPanelModel }) @{
  useStore(props.model.tick$)

  const model = props.model
  const snap = model.snapshot()
  const connected = snap.status === 'connected'

  if (!model.backends.length || model.scope === 'styles' || (connected && snap.entries.length)) {
    return null
  }

  return (
    <VStack className="panel-header">
      <HStack className="panel-toolbar">
        <PanelTarget {model} />
        <View className="panel-spacer" />
      </HStack>
      @if (!connected) {
        <Text
          id="status"
          className="panel-note panel-status--offline"
          accessibilityLiveRegion="polite"
        >
          {snap.status === 'connecting'
            ? 'Connecting to target…'
            : snap.status === 'idle'
              ? 'Choose a target'
              : 'Target disconnected'}
        </Text>
      }
    </VStack>
  )
}

function ElementSummary(props: { element: SelectedElement }) @{
  const [expanded, setExpanded] = useState(false)
  const { token } = useTheme()
  const element = props.element
  const selector = element.id ? `${element.tag}#${element.id}` : element.tag
  const identity = element.component ? `${element.component}, ${selector}` : selector

  <VStack className="panel-element">
    <Pressable
      className="panel-element-trigger"
      corners={6}
      accessibilityLabel={`Element details for ${identity}`}
      accessibilityState={{ expanded }}
      onPress={() => setExpanded(!expanded)}
    >
      <HStack className="panel-element-heading">
        <VStack className="panel-element-identity">
          @if (element.component) {
            <Text className="panel-component-name" maxLines={1}>
              {element.component}
            </Text>
          }
          <Text className="panel-code" maxLines={1}>
            {selector}
          </Text>
        </VStack>
        <Icon
          icon={expanded ? tabler.chevronDown : tabler.chevronRight}
          size={16}
          color={token('--color-icon-secondary')}
        />
      </HStack>
    </Pressable>
    @if (expanded) {
      <VStack className="panel-element-details">
        <Text className="panel-code">{`Tag: ${element.tag}`}</Text>
        @if (element.id) {
          <Text className="panel-code">{`ID: ${element.id}`}</Text>
        }
        @if (element.classes.length) {
          <Text className="panel-code">{`Classes: ${element.classes.join(' ')}`}</Text>
        }
        <Text className="panel-code">{`Path: ${element.path}`}</Text>
      </VStack>
    }
  </VStack>
}

function PanelContent(props: { model: TweaksPanelModel; view: EditorViewState }) @{
  const [contentHeight, setContentHeight] = useState(0)
  const initialOffset = useRef(props.view.offset)
  const content = usePanelContent(initialOffset.current, setContentHeight)

  useStore(props.model.tick$)

  const model = props.model
  const [query, setQuery] = useState(props.view.query)
  const scroll = useRef<ScrollableAreaHandle | null>(null)

  const inputs = useRef(new Map<string, TextInputHandle>())
  const snap = model.snapshot()
  const connected = snap.status === 'connected'
  const restored = useRef(false)

  useEffect(() => {
    const handle = scroll.current

    if (!handle || !connected) {
      return
    }

    if (!restored.current) {
      handle.scrollToOffset({ block: initialOffset.current })
      restored.current = true
    }

    const viewport = handle.native

    return observePanelViewport(viewport, () => {
      props.view.offset = panelScrollOffset(viewport)
    })
  }, [connected, props.view])

  const disabled = !connected || snap.saving
  const groups = model.groupedEntries()
  const motionSessionId = model.motionSession?.sessionId
  if (motionSessionId && !groups.some(({ group }) => group === FRAMEWORK_GROUP)) {
    groups.unshift({ group: FRAMEWORK_GROUP, entries: [] })
  }

  useEffect(() => {
    if (motionSessionId) {
      model.requestMotionRate(motionSessionId)
    }
  }, [model, motionSessionId])

  const styleGroups = model.groupedStyles()
  const bind = (key: string, input: TextInputHandle | null) => {
    if (input) {
      inputs.current.set(key, input)
    } else {
      inputs.current.delete(key)
    }
  }

  return (
    <>
      @if (model.scope === 'styles' && model.backends.length > 0) {
        <HStack className="panel-toolbar panel-style-toolbar">
          @if (model.selectedElement) {
            <HStack className="panel-input-frame panel-property-filter">
              <TextInput
                id="style-filter"
                className="panel-field"
                size="sm"
                value={query}
                placeholder="Filter properties"
                accessibilityLabel="Filter properties"
                onChange={(value) => {
                  props.view.query = value
                  setQuery(value)
                }}
                onSubmit={() => {
                  // The map can hold a handle whose row already unmounted —
                  // focus() on it throws, so take the first live handle.
                  for (const [key, handle] of inputs.current) {
                    try {
                      handle.focus()
                      break
                    } catch {
                      inputs.current.delete(key)
                    }
                  }
                }}
              />
            </HStack>
          } @else {
            <View className="panel-spacer" />
          }
          <PanelTarget {model} />
          <Action
            id="pick"
            label={snap.picking ? 'Cancel pick' : 'Pick element'}
            icon={tabler.crosshair}
            active={snap.picking}
            disabled={disabled || !snap.clients.some((client) => client.label === 'web')}
            onPress={() => model.pick(!snap.picking)}
          />
        </HStack>
      }
      <ScrollableArea
        id="panel-scroll"
        ref={[scroll, content.viewportRef]}
        className="panel-scroll"
        style={
          { '--panel-content-height': `${contentHeight}px` } as CSSProperties &
            Record<`--${string}`, string>
        }
      >
        <VStack
          id="panel-content"
          className="panel-content"
          ref={content.ref}
          style={{ minHeight: contentHeight }}
        >
          {model.backends.length === 0 ? (
            <Text id="backends.empty" className="panel-note panel-empty">
              No tweaks backend — run the app with `xplat dev`
            </Text>
          ) : null}
          {connected && model.scope === 'tweaks' && snap.entries.length === 0 ? (
            <Text id="entries.empty" className="panel-note panel-empty">
              No tweaks on screen. Open a screen that calls useTweak.
            </Text>
          ) : null}
          {groups.length ? (
            <VStack className="panel-section">
              {groups.map((g, index) => (
                <TweakGroup
                  key={g.group}
                  model={props.model}
                  group={g.group}
                  view={props.view}
                  entries={g.entries}
                  showTarget={index === 0 && connected}
                  disabled={disabled}
                  motionSessionId={g.group === FRAMEWORK_GROUP ? motionSessionId : undefined}
                  motionRate={g.group === FRAMEWORK_GROUP ? model.motionRate : undefined}
                />
              ))}
            </VStack>
          ) : null}
          @if (
            model.scope === 'styles' &&
            model.backends.length > 0
          ) {
            <VStack id="styles.section" className="panel-section">
              @if (snap.picking) {
                <Text className="panel-note">
                  Click an element in the running web app.
                </Text>
              }
              @if (model.selectedElement) {
                <>
                  <ElementSummary element={model.selectedElement} />
                  @if (
                    connected &&
                    !styleGroups.length
                  ) {
                    <Text className="panel-note panel-empty">
                      This element has no editable style sources.
                    </Text>
                  }
                </>
              } @else if (connected && !snap.picking) {
                <Text className="panel-note panel-empty">
                  Pick an element to edit its styles.
                </Text>
              } @else if (!connected) {
                <Text className="panel-note panel-empty">
                  {snap.status === 'connecting'
                    ? 'Connecting to target…'
                    : 'Choose a connected target'}
                </Text>
              }
              {model.selectedElement &&
                styleGroups.map((g) => (
                  <VStack key={g.file} className="panel-file-group">
                    @if (g.sites.length > 1) {
                      <Text className="panel-source" maxLines={1}>
                        {g.file}
                      </Text>
                    }
                    {g.sites.map((site) => (
                      <StyleSite
                        key={site.id}
                        model={props.model}
                        site={site}
                        query={query}
                        showFile={g.sites.length === 1}
                        view={props.view}
                        disabled={disabled}
                        bind={bind}
                      />
                    ))}
                  </VStack>
                ))}
            </VStack>
          }
        </VStack>
      </ScrollableArea>
    </>
  )
}

function PanelFooter(props: { model: TweaksPanelModel }) @{
  useStore(props.model.tick$)

  const model = props.model
  const snap = model.snapshot()
  const dirty = model.dirtyCount()
  const liveOnly = snap.entries.filter((entry) => entry.dirty && !entry.writable).length
  const saveable = dirty - liveOnly
  const connected = snap.status === 'connected'
  const disabled = !connected || snap.saving

  if (
    (model.scope === 'styles' && !model.selectedElement) ||
    (!dirty && !snap.saving && !snap.saveResult)
  )
    return null

  <VStack className="panel-footer" accessibilityLiveRegion="polite">
    @if (snap.saving) {
      <Text className="panel-note">Saving…</Text>
    } @else if (snap.saveResult) {
      <Text id="save-result" className={snap.saveResult.ok ? 'panel-note' : 'panel-error'}>
        {snap.saveResult.ok
          ? `Saved ${snap.saveResult.saved.length} file(s)`
          : snap.saveResult.errors
              .map((e) => `${e.file ? `${e.file}: ` : ''}${e.message}`)
              .join('; ')}
      </Text>
    }
    @if (dirty > 0) {
      <HStack className="panel-footer-actions">
        <Text id="dirty-count" className="panel-note panel-unsaved">
          {`${saveable ? `${saveable} unsaved change${saveable === 1 ? '' : 's'}` : ''}${liveOnly ? `${saveable ? ' · ' : ''}${liveOnly} live only` : ''}${snap.unmountedDirty.length ? ` (${snap.unmountedDirty.length} off screen)` : ''}`}
        </Text>
        <Action
          id="revert-all"
          label="Revert"
          disabled={disabled}
          onPress={() => model.revertAll()}
        />
        <Action
          id="save"
          label="Save to source"
          primary
          disabled={disabled || !saveable}
          onPress={() => model.save()}
        />
      </HStack>
    }
  </VStack>
}

function EditorPanel(props: DevtoolsPanelPluginProps & { scope: EditorScope }) @{
  const modelRef = useLazyRef(() => new TweaksPanelModel(props.connection, props.scope))
  const model = modelRef.current
  const view = editorView(props.connection, props.scope)

  useEffect(() => {
    if (view.targetId) {
      model.select(view.targetId, view.pickFilter, view.element)
    }

    const rememberTarget = () => {
      view.targetId = model.targetId
      view.pickFilter = model.pickFilter
      view.element = model.selectedElement
    }

    const unsubscribe = model.subscribe(rememberTarget)

    model.start()
    return () => {
      unsubscribe()
      model.dispose()
    }
  }, [])

  useEffect(() => {
    if (props.scope === 'styles' && props.inspection && view.lastInspection !== props.inspection) {
      view.lastInspection = props.inspection
      model.inspect(props.inspection)
    }
  }, [props.inspection])

  <VStack id={`${props.scope}-panel`} className="tweaks-panel">
    <PanelHeader model={model} />
    <PanelContent model={model} {view} />
    <PanelFooter model={model} />
  </VStack>
}

export function TweaksPanel(props: DevtoolsPanelPluginProps) @{
  <EditorPanel {...props} scope="tweaks" />
}

export function StylesPanel(props: DevtoolsPanelPluginProps) @{
  <EditorPanel {...props} scope="styles" />
}
