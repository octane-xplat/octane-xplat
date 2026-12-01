/** @jsxImportSource @octane-xplat/jsx */
import { useEffect, useRef, useState } from 'octane'
import { motion, useReducedMotion } from '@octane-xplat/motion'
import {
  Button,
  DropdownMenu,
  HStack,
  ScrollableArea,
  Text,
  TextInput,
  VStack,
  type ScrollableAreaHandle,
  type TextInputHandle,
} from '@octane-xplat/ui'

import type { DevActionRef, SessionSnapshot } from '../types'
import { ActionKeyboard, focusActionRow } from './ActionKeyboard.tsrx'
import { devtoolsPlatform } from './icons'
import { panelScrollOffset } from './log-scroll'
import { actionRunKey, type ActionRun } from './model'

type Draft = ReadonlyMap<string, string>
type FieldError = { name: string; message: string }

const EMPTY_DRAFT: Draft = new Map()

function actionStatus(run: ActionRun | undefined) {
  switch (run?.status) {
    case 'running':
      return 'Running…'
    case 'succeeded':
      return 'Succeeded'
    case 'failed':
      return 'Failed'
    case 'cancelled':
      return 'Cancelled'
  }
}

function actionError(error: unknown) {
  if (typeof error === 'string') {
    return error
  }

  if (
    error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message
  }

  return error === undefined ? undefined : JSON.stringify(error)
}

function fieldType(field: unknown) {
  return field && typeof field === 'object' && 'type' in field ? field.type : undefined
}

function fieldDefault(field: unknown) {
  return field && typeof field === 'object' && 'default' in field ? field.default : undefined
}

function fieldDescription(field: unknown) {
  return field &&
    typeof field === 'object' &&
    'description' in field &&
    typeof field.description === 'string'
    ? field.description
    : undefined
}

function parseField(type: unknown, text: string): unknown {
  if (type === 'string') {
    return text
  }

  const value: unknown = JSON.parse(text)

  if (
    (type === 'integer' && (typeof value !== 'number' || !Number.isInteger(value))) ||
    (type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) ||
    (type === 'boolean' && typeof value !== 'boolean') ||
    (type === 'array' && !Array.isArray(value)) ||
    (type === 'object' && (value === null || typeof value !== 'object' || Array.isArray(value)))
  ) {
    throw new Error('Field type mismatch')
  }

  return value
}

function ActionLaunch(props: {
  action: DevActionRef
  draft: Draft
  run?: ActionRun
  target: string
  onEdit: (name: string, value: string) => void
  onRun: (input: Record<string, unknown>) => void
  onBack: () => void
}) @{
  const action = props.action
  const title = action.title || action.id
  const fields = Object.entries(action.input?.fields ?? {})
  const [error, setError] = useState<FieldError | undefined>(undefined)
  const inputs = useRef(new Map<string, TextInputHandle>())
  const back = useRef<object | null>(null)
  const reducedMotion = useReducedMotion()
  const available = action.availability?.ready !== false
  const running = props.run?.status === 'running'

  useEffect(() => {
    const first = fields[0]
    const timer = setTimeout(() => {
      if (first && available) {
        inputs.current.get(first[0])?.focus()
      } else {
        focusActionRow(back.current ?? undefined)
      }
    }, 0)

    return () => clearTimeout(timer)
  }, [])

  const submit = () => {
    if (!available || running) {
      return
    }

    const input: Record<string, unknown> = Object.create(null)

    for (const [name, field] of fields) {
      const value = props.draft.get(name)
      const type = fieldType(field)

      if (value === undefined || (value.trim() === '' && type !== 'string')) {
        if (fieldDefault(field) !== undefined) {
          continue
        }

        setError({ name, message: `Enter ${name}.` })
        inputs.current.get(name)?.focus()
        return
      }

      try {
        input[name] = parseField(type, value)
      } catch {
        const expected = type === 'integer' ? 'whole number' : String(type ?? 'JSON value')

        setError({ name, message: `Enter a valid ${expected}.` })
        inputs.current.get(name)?.focus()
        return
      }
    }

    setError(undefined)
    props.onRun(input)
  }

  <ActionKeyboard onEscape={props.onBack}>
    <motion.View
      className="dt-action-launch"
      initial={reducedMotion ? false : { x: 10, opacity: 0.6 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.14, ease: 'easeOut' }}
    >
      <ScrollableArea className="dt-main">
        <VStack className="dt-content dt-action-form">
          <Button
            ref={back}
            className="dt-action-back"
            label="Back to actions"
            accessibilityHint="Escape"
            endContent={<Text className="dt-meta">Esc</Text>}
            icon="xplat-chevron-left"
            variant="ghost"
            size="sm"
            onPress={props.onBack}
          />
          <Text className="dt-action-title">{title}</Text>
          @if (action.description) {
            <Text className="dt-meta">{action.description}</Text>
          }
          @for (const [name, field] of fields; key name) {
            const type = fieldType(field)
            const fallback = fieldDefault(field)

            <TextInput
              ref={(handle) => {
                if (handle) {
                  inputs.current.set(name, handle)
                } else {
                  inputs.current.delete(name)
                }
              }}
              label={name}
              description={fieldDescription(field)}
              keyboardType={
                type === 'integer' ? 'number' : type === 'number' ? 'decimal' : undefined
              }
              placeholder={
                fallback === undefined
                  ? undefined
                  : typeof fallback === 'string'
                    ? fallback
                    : JSON.stringify(fallback)
              }
              value={props.draft.get(name) ?? ''}
              status={
                error?.name === name ? { type: 'error', message: error.message } : undefined
              }
              isDisabled={!available}
              onChange={(value) => {
                if (error?.name === name) {
                  setError(undefined)
                }

                props.onEdit(name, value)
              }}
              onSubmit={submit}
            />
          }
          @if (!available) {
            <Text className="dt-meta">
              {action.availability?.reason ?? 'Action unavailable'}
            </Text>
          }
          @if (props.run) {
            <ActionResult run={props.run} />
          }
        </VStack>
      </ScrollableArea>
      @if (fields.length) {
        <HStack className="dt-action-footer">
          <Button
            label="Run action"
            accessibilityLabel={`Run ${title} on ${props.target}`}
            accessibilityHint="Enter"
            endContent={<Text className="dt-meta dt-action-enter">Enter</Text>}
            variant="primary"
            size="sm"
            icon="devtools-player-play"
            isLoading={running}
            isDisabled={!available}
            onPress={submit}
          />
        </HStack>
      }
    </motion.View>
  </ActionKeyboard>
}

function ActionResult(props: { run: ActionRun }) @{
  const [details, setDetails] = useState(false)
  const error = actionError(props.run.error)

  <VStack className={['dt-outcome', `dt-outcome-${props.run.status}`]} corners={6}>
    <HStack className="dt-action-buttons">
      <Text className="dt-outcome-status" accessibilityLiveRegion="polite">
        {actionStatus(props.run)}
      </Text>
      @if (props.run.result !== undefined) {
        <Button
          label={details ? 'Hide details' : 'Details'}
          size="sm"
          variant="ghost"
          onPress={() => setDetails(!details)}
        />
      }
    </HStack>
    @if (error) {
      <Text className="dt-action-error">{error}</Text>
    }
    @if (details && props.run.result !== undefined) {
      <Text className="dt-pre">{JSON.stringify(props.run.result, null, 2)}</Text>
    }
  </VStack>
}

export function Actions(props: {
  session?: SessionSnapshot
  runs: ReadonlyMap<string, ActionRun>
  invoke: (actionId: string, input: Record<string, unknown>) => void
}) @{
  const [openId, setOpenId] = useState<string | null>(null)
  const [drafts, setDrafts] = useState(new Map<string, Draft>())
  const scroll = useRef<ScrollableAreaHandle | null>(null)
  const rows = useRef(new Map<string, object>())
  const resultsButton = useRef<object | null>(null)
  const restore = useRef<{ focus: () => object | undefined; offset: number } | undefined>(undefined)
  const session = props.session
  const actions = session?.actions ?? []
  const groups = new Map<string, DevActionRef[]>()

  for (const item of actions) {
    const name = (typeof item.group === 'string' && item.group.trim()) || 'General'
    const group = groups.get(name)

    if (group) {
      group.push(item)
    } else {
      groups.set(name, [item])
    }
  }

  const action = actions.find(({ id }) => id === openId)
  const target = session ? (devtoolsPlatform(session.platform)?.label ?? session.platform) : ''
  const runFor = (id: string) =>
    session ? props.runs.get(actionRunKey(session.sessionId, id)) : undefined

  const openAction = (id: string, focus: () => object | undefined) => {
    const viewport = scroll.current?.native

    restore.current = { focus, offset: viewport ? panelScrollOffset(viewport) : 0 }
    setOpenId(id)
  }

  const results = actions.flatMap((item) => {
    const run = runFor(item.id)

    if (!run || run.status === 'running' || Object.keys(item.input?.fields ?? {}).length) {
      return []
    }

    return [
      {
        type: 'action' as const,
        key: item.id,
        label: item.title || item.id,
        description: actionStatus(run),
        onSelect: () => openAction(item.id, () => resultsButton.current ?? undefined),
      },
    ]
  })

  useEffect(() => {
    const previous = restore.current

    if (action || !previous) {
      return
    }

    if (openId !== null) {
      setOpenId(null)
    }

    const timer = setTimeout(() => {
      scroll.current?.scrollToOffset({ block: previous.offset })
      focusActionRow(previous.focus())
      restore.current = undefined
    }, 0)

    return () => clearTimeout(timer)
  }, [action, openId])

  @if (action) {
    <ActionLaunch
      key={action.id}
      {action}
      {target}
      run={runFor(action.id)}
      draft={drafts.get(action.id) ?? EMPTY_DRAFT}
      onEdit={(name, value) => {
        setDrafts((previous) =>
          new Map(previous).set(action.id, new Map(previous.get(action.id)).set(name, value)),
        )
      }}
      onRun={(input) => props.invoke(action.id, input)}
      onBack={() => setOpenId(null)}
    />
  } @else {
    <>
      <ScrollableArea className="dt-main" ref={scroll}>
        <VStack className="dt-content dt-action-list">
          @for (const [name, items] of groups; key name) {
            <VStack
              className="dt-action-group"
              accessibilityLabel={name}
              web={{ role: 'group' }}
            >
              <Text
                className="dt-action-group-title"
                web={{ role: 'heading', 'aria-level': 2 }}
              >
                {name}
              </Text>
              @for (const item of items; index index; key item.id) {
                const title = item.title || item.id
                const hasInputs = Object.keys(item.input?.fields ?? {}).length > 0
                const run = runFor(item.id)
                const reason =
                  item.availability?.ready === false
                    ? (item.availability.reason ?? 'Action unavailable')
                    : undefined

                const status = reason ?? actionStatus(run)

                <Button
                  ref={(view) => {
                    if (view) {
                      rows.current.set(item.id, view)
                    } else {
                      rows.current.delete(item.id)
                    }
                  }}
                  className={['dt-action-row', index > 0 && 'dt-action-row--divided']}
                  label={title}
                  size="sm"
                  variant="ghost"
                  accessibilityLabel={`${hasInputs ? 'Configure' : 'Run'} ${title} on ${target}${status ? `, ${status}` : ''}`}
                  isDisabled={
                    reason !== undefined || (!hasInputs && run?.status === 'running')
                  }
                  endContent={
                    <Text className="dt-meta" maxLines={1}>
                      {status ?? (hasInputs ? 'Configure' : 'Run')}
                    </Text>
                  }
                  onPress={() => {
                    if (hasInputs) {
                      openAction(item.id, () => rows.current.get(item.id))
                    } else {
                      props.invoke(item.id, {})
                    }
                  }}
                />
              }
            </VStack>
          } @empty {
            <Text className="dt-empty">
              {session
                ? 'No dev actions are available in this app session.'
                : 'No app sessions connected.'}
            </Text>
          }
        </VStack>
      </ScrollableArea>
      @if (results.length) {
        <HStack className="dt-action-footer">
          <DropdownMenu
            button={{ label: 'Results', ref: resultsButton, variant: 'ghost', size: 'sm' }}
            items={results}
          />
        </HStack>
      }
    </>
  }
}
