/** @jsxImportSource @octane-xplat/jsx */
import { useEffect, useRef, useState } from 'octane'
import {
  Button,
  ColorPicker,
  HStack,
  Icon,
  Popover,
  Pressable,
  ScrollableArea,
  Text,
  TextInput,
  useTheme,
  View,
  VStack,
  type TextInputHandle,
  type VStackProps,
} from '@octane-xplat/ui'
import { DevtoolsSwitch } from '@octane-xplat/devtools/panel'
import { EditorInputFrame, useStepButtonRef } from './EditorInputFrame.tsrx'
import { steppedNumber, type EditorKeyEvent } from './numeric-input'
import { colorWithAlpha, parseColor, serializeEditedColor, stepStyleValue } from './style-values'
import type { EditorToken, EditorTokenWrite } from '../protocol.ts'

export interface ValueProps {
  label: string
  value: string
  disabled?: boolean
  inputRef?: { current: TextInputHandle | null }
  autoOpen?: boolean
  onChange(value: string): void
  onDelete?: () => void
}

export interface TokenEditing {
  writeToken?: (edit: Omit<EditorTokenWrite, 'type'>) => void
  tokenMessage?: string
}

function stepEvent(key: string): EditorKeyEvent {
  return {
    key,
    altKey: false,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    isComposing: false,
    defaultPrevented: false,
    preventDefault() {},
  }
}

function StepButtons(props: {
  label: string
  disabled?: boolean
  onStep(event: EditorKeyEvent): void
}) @{
  const incrementRef = useStepButtonRef()
  const decrementRef = useStepButtonRef()
  const pointer = useRef<Pick<EditorKeyEvent, 'altKey' | 'shiftKey'> | null>(null)
  const remember = (event: Pick<EditorKeyEvent, 'altKey' | 'shiftKey' | 'preventDefault'>) => {
    event.preventDefault()
    const { altKey, shiftKey } = event
    pointer.current = { altKey, shiftKey }
  }
  const step = (key: string, source: string) => {
    const modifiers = source === 'pointer' ? pointer.current : null
    pointer.current = null
    props.onStep({ ...stepEvent(key), ...modifiers })
  }
  <VStack className="panel-stepper">
    <Button
      ref={incrementRef}
      label={`Increment ${props.label}`}
      icon="xplat-chevron-up"
      isIconOnly
      size="sm"
      variant="ghost"
      isDisabled={props.disabled}
      web={{ tabIndex: -1, onpointerdown: remember }}
      onPress={(event) => step('ArrowUp', event.source)}
    />
    <Button
      ref={decrementRef}
      label={`Decrement ${props.label}`}
      icon="xplat-chevron-down"
      isIconOnly
      size="sm"
      variant="ghost"
      isDisabled={props.disabled}
      web={{ tabIndex: -1, onpointerdown: remember }}
      onPress={(event) => step('ArrowDown', event.source)}
    />
  </VStack>
}

export function ValueNumber(props: {
  min?: number
  max?: number
  step?: number
  value: number
  label: string
  disabled?: boolean
  onValueChange: (value: number) => void
}) @{
  const [draft, setDraft] = useState<string | null>(null)
  const { min, max, step } = props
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

  const adjust = (event: EditorKeyEvent) => {
    if (props.disabled) return
    const current = draft === null ? props.value : (parse(draft) ?? props.value)
    const next = steppedNumber(event, current, step)
    if (next !== undefined) {
      event.preventDefault()
      setDraft(null)
      props.onValueChange(clamp(next))
    }
  }

  <EditorInputFrame className="panel-input-frame" onKeyDown={adjust}>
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
    <StepButtons label={props.label} disabled={props.disabled} onStep={adjust} />
  </EditorInputFrame>
}

export function ValueText(props: ValueProps & { property?: string }) @{
  const step = (event: EditorKeyEvent) => {
    if (props.disabled) return
    if (props.onDelete && (event.metaKey || event.ctrlKey) && event.key === 'Backspace') {
      event.preventDefault()
      props.onDelete()
      return
    }
    const next = props.property && stepStyleValue(props.property, props.value, event)
    if (next !== undefined && next !== '') {
      event.preventDefault()
      props.onChange(next)
    }
  }

  const steppable =
    props.property &&
    stepStyleValue(props.property, props.value, stepEvent('ArrowUp')) !== undefined
  <EditorInputFrame
    className={['panel-input-frame', props.disabled && 'panel-input-frame--disabled']}
    onKeyDown={step}
  >
    <TextInput
      ref={props.inputRef}
      className="panel-field panel-code"
      size="sm"
      accessibilityLabel={props.label}
      value={props.value}
      isDisabled={props.disabled}
      onChange={props.onChange}
    />
    @if (steppable) {
      <StepButtons label={props.label} disabled={props.disabled} onStep={step} />
    }
  </EditorInputFrame>
}

export interface ChoiceOption {
  id: string
  label: string
  value: string
  group?: string
  swatch?: string
  fontFamily?: string
}

export function ValueChoices(
  props: ValueProps & {
    options: readonly ChoiceOption[]
    selectedId?: string
    onSelect?: (option: ChoiceOption) => void
    onPreview?: (value: string | null, option?: ChoiceOption) => void
    allowCustom?: boolean
    footer?: VStackProps['children']
  },
) @{
  const { token } = useTheme()
  const anchor = useRef<object | null>(null)
  const search = useRef<TextInputHandle | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(-1)
  const cleanup = useRef(props.onPreview)
  cleanup.current = props.onPreview
  useEffect(() => () => cleanup.current?.(null), [])
  useEffect(() => {
    if (props.autoOpen) setOpen(true)
  }, [props.autoOpen])
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => search.current?.focus(), 0)
      return () => clearTimeout(timer)
    }
  }, [open])

  const options = props.options.filter((option) =>
    `${option.label} ${option.group ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const selectedId =
    props.selectedId ?? props.options.find(({ value }) => value === props.value)?.id
  const pick = (option: ChoiceOption) => {
    if (props.onSelect) props.onSelect(option)
    else props.onChange(option.value)
    props.onPreview?.(null)
    setOpen(false)
  }
  const dismiss = () => {
    props.onPreview?.(null)
    setOpen(false)
  }

  const rows = options.map((option, index) => ({
    option,
    heading: option.group === options[index - 1]?.group ? undefined : option.group,
  }))
  const scrollOptions = rows.length + rows.filter(({ heading }) => heading).length > 7
  const optionList = (
    <VStack>
      @for (const { option, heading } of rows; index index; key option.id) {
        <VStack>
          @if (heading) {
            <Text className="panel-note panel-editor-option" maxLines={1}>
              {heading}
            </Text>
          }
          <Pressable
            className={[
              'panel-editor-option',
              active === index && 'panel-editor-option-active',
            ]}
            accessibilityLabel={option.label}
            accessibilityState={{ selected: option.id === selectedId }}
            web={{
              onpointerenter: () => {
                setActive(index)
                props.onPreview?.(option.value, option)
              },
              onpointerleave: () => props.onPreview?.(null),
            }}
            onPress={() => pick(option)}
          >
            <HStack className="panel-editor-line">
              @if (option.swatch) {
                <View
                  className="panel-color-swatch"
                  style={{ backgroundColor: option.swatch }}
                />
              }
              <Text
                maxLines={1}
                style={
                  option.fontFamily ? { fontFamily: option.fontFamily } : undefined
                }
              >
                {option.label}
              </Text>
            </HStack>
          </Pressable>
        </VStack>
      } @empty {
        <VStack>
          @if (props.allowCustom && query.trim()) {
            <Button
              label={`Use ${query.trim()}`}
              size="sm"
              variant="ghost"
              onPress={() =>
                pick({ id: 'custom', label: query.trim(), value: query.trim() })
              }
            />
          } @else {
            <Text className="panel-note panel-editor-option">
              No matching values.
            </Text>
          }
        </VStack>
      }
    </VStack>
  )

  <VStack className="panel-value-choice">
    <Pressable
      ref={anchor}
      className="panel-input-frame panel-value-trigger"
      accessibilityLabel={props.label}
      accessibilityState={{ expanded: open }}
      disabled={props.disabled}
      onPress={() => {
        if (open) {
          dismiss()
          return
        }
        setQuery('')
        setActive(-1)
        setOpen(true)
      }}
    >
      <HStack className="panel-value-trigger-content">
        <Text className="panel-value-label" maxLines={1}>
          {props.value}
        </Text>
        <Icon name="xplat-chevron-down" size={14} />
      </HStack>
    </Pressable>
    <Popover
      anchor={anchor}
      open={open}
      onDismiss={dismiss}
      alignment="end"
      className="panel-editor-popover"
    >
      <VStack className="panel-editor-stack">
        <EditorInputFrame
          className="panel-input-frame"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              dismiss()
            } else if (options.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
              event.preventDefault()
              const next =
                active < 0 && event.key === 'ArrowUp'
                  ? options.length - 1
                  : (active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) %
                    options.length
              setActive(next)
              props.onPreview?.(options[next].value, options[next])
            }
          }}
        >
          <TextInput
            ref={search}
            size="sm"
            accessibilityLabel={`Search ${props.label}`}
            placeholder="Search"
            startIcon={
              <Icon name="xplat-search" size={14} color={token('--color-text-secondary')} />
            }
            value={query}
            onChange={(value) => {
              setQuery(value)
              setActive(-1)
              props.onPreview?.(null)
            }}
            onSubmit={() => {
              const option = options[active < 0 ? 0 : active]
              if (option) pick(option)
              else if (props.allowCustom && query.trim())
                pick({ id: 'custom', label: query.trim(), value: query.trim() })
            }}
          />
        </EditorInputFrame>
        @if (scrollOptions) {
          <ScrollableArea className="panel-editor-options">{optionList}</ScrollableArea>
        } @else {
          <>{optionList}</>
        }
        {props.footer}
      </VStack>
    </Popover>
  </VStack>
}

export function TokenAuthor(
  props: TokenEditing & {
    category: 'colors' | 'fonts'
    tokens: readonly EditorToken[]
    selected?: EditorToken
    initialValue: string
  },
) @{
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [value, setValue] = useState('')
  const [semantic, setSemantic] = useState(false)
  const begin = (token?: EditorToken) => {
    setName(token?.name ?? '')
    setSemantic(Boolean(token?.semantic))
    setValue(token?.value ?? props.initialValue)
    setEditing(true)
  }
  const references = props.tokens.filter((token) => !token.semantic && token.name !== name)

  <VStack className="panel-editor-stack">
    <HStack className="panel-editor-line">
      <Button label="New token" size="sm" variant="ghost" onPress={() => begin()} />
      @if (props.selected?.writable) {
        <Button
          label="Edit token"
          size="sm"
          variant="ghost"
          onPress={() => begin(props.selected)}
        />
      }
    </HStack>
    @if (editing) {
      <VStack className="panel-editor-stack">
        <TextInput label="Token name" size="sm" value={name} onChange={setName} />
        <DevtoolsSwitch
          label="Semantic token"
          value={semantic}
          onChange={(next) => {
            setSemantic(next)
            setValue(next ? '' : props.initialValue)
          }}
        />
        @if (semantic) {
          <ValueChoices
            label="Token reference"
            value={value || 'Choose token'}
            onChange={setValue}
            options={references.map(({ name }) => ({
              id: name,
              label: name,
              value: `token(${props.category}.${name})`,
            }))}
          />
        } @else if (props.category === 'colors') {
          <ColorPicker
            value={parseColor(value)?.hex ?? '#000000'}
            onChange={setValue}
            shouldSelectOnPress
          />
        } @else {
          <TextInput label="Font family" size="sm" value={value} onChange={setValue} />
        }
        <HStack className="panel-editor-line">
          <Button
            label="Cancel"
            size="sm"
            variant="ghost"
            onPress={() => setEditing(false)}
          />
          <Button
            label="Save token"
            size="sm"
            isDisabled={!name.trim() || !value.trim()}
            onPress={() =>
              props.writeToken?.({
                category: props.category,
                name: name.trim(),
                value: value.trim(),
                semantic,
              })
            }
          />
        </HStack>
      </VStack>
    }
    @if (props.tokenMessage) {
      <Text className="panel-note" accessibilityLiveRegion="polite">
        {props.tokenMessage}
      </Text>
    }
  </VStack>
}

export function ValueColor(
  props: ValueProps &
    TokenEditing & {
      tokens?: readonly EditorToken[]
      wrapToken?: boolean
      onPreview?: (value: string | null) => void
    },
) @{
  const anchor = useRef<object | null>(null)
  const trigger = useRef<object | null>(null)
  const [open, setOpen] = useState(false)
  const [sample, setSample] = useState<string | null>(null)
  // The session can echo an earlier edit while the latest commit is in flight.
  const [pending, setPending] = useState<{ value: string; readbacks: readonly string[] } | null>(
    null,
  )
  const awaiting =
    pending !== null && pending.readbacks.includes(props.value) && pending.value !== props.value
  const source = awaiting ? pending.value : props.value
  const cleanup = useRef(props.onPreview)
  cleanup.current = props.onPreview
  useEffect(() => () => cleanup.current?.(null), [])
  useEffect(() => {
    if (props.autoOpen) setOpen(true)
  }, [props.autoOpen])
  useEffect(() => {
    if (!awaiting) setPending(null)
  }, [awaiting, props.value])
  const currentToken = /^token\(colors\.(.*)\)$/.exec(source)?.[1] ?? source
  const [tokenName, tokenAlpha] = currentToken.split('/')
  const matchingToken = props.tokens?.find(({ name }) => name === tokenName)
  const tokenOpacity = /^\d+(?:\.\d+)?%?$/.test(tokenAlpha ?? '')
    ? Math.min(1, Number(tokenAlpha.replace(/%$/, '')) / 100)
    : 1
  const semanticName = /^token\(colors\.(.*)\)$/.exec(matchingToken?.value ?? '')?.[1]
  const semanticColor = props.tokens?.find(({ name }) => name === semanticName)?.value
  const color = parseColor(semanticColor ?? matchingToken?.value ?? source)
  const shownHex = sample ?? color?.hex
  const alpha = matchingToken ? tokenOpacity : (color?.alpha ?? 1)
  const commit = (value: string) => {
    setPending((previous) => ({
      value,
      readbacks: previous
        ? [...new Set([...previous.readbacks, previous.value, props.value])]
        : [props.value],
    }))
    setSample(null)
    props.onChange(value)
    props.onPreview?.(null)
  }
  const close = () => {
    setSample(null)
    props.onPreview?.(null)
    setOpen(false)
  }
  const tokenValue = (name: string, amount = 100) => {
    const value = amount === 100 ? name : `${name}/${amount}`
    return props.wrapToken || currentToken !== source ? `token(colors.${value})` : value
  }
  const opacity = (amount: number) =>
    matchingToken
      ? tokenValue(matchingToken.name, amount)
      : serializeEditedColor(source, color?.hex ?? '#000000', amount / 100)

  <HStack ref={anchor} className="panel-color-editor">
    <Pressable
      ref={trigger}
      className="panel-color-trigger"
      accessibilityLabel={`Pick ${props.label} color`}
      accessibilityState={{ expanded: open }}
      disabled={props.disabled}
      onPress={() => (open ? close() : setOpen(true))}
    >
      <View
        className="panel-color-swatch"
        style={{
          backgroundColor: shownHex
            ? colorWithAlpha(shownHex, alpha)
            : (matchingToken?.value ?? 'transparent'),
        }}
      />
    </Pressable>
    <ValueText {...props} value={sample ? serializeEditedColor(source, sample, alpha) : source} />
    <Popover
      anchor={anchor}
      finalFocusRef={trigger}
      open={open}
      onDismiss={close}
      alignment="end"
      className="panel-editor-popover"
    >
      <VStack className="panel-editor-stack">
        <ColorPicker
          accessibilityLabel={props.label}
          value={shownHex ?? '#000000'}
          shouldSelectOnPress
          onChange={(hex) => {
            setSample(hex)
            props.onPreview?.(serializeEditedColor(source, hex, alpha))
          }}
          onChangeEnd={(hex) => commit(serializeEditedColor(source, hex, alpha))}
        />
        <HStack className="panel-editor-line">
          <Text>Opacity</Text>
          <ValueNumber
            label="Opacity"
            min={0}
            max={100}
            step={1}
            value={Math.round(alpha * 100)}
            onValueChange={(value) => commit(opacity(value))}
          />
        </HStack>
        @if (props.tokens?.length) {
          <ValueChoices
            label={`${props.label} token`}
            value={matchingToken?.name ?? 'Choose token'}
            options={props.tokens.map(({ name, value }) => ({
              id: name,
              label: name,
              value: tokenValue(name, Math.round(alpha * 100)),
              swatch: value,
            }))}
            onChange={commit}
            onPreview={props.onPreview}
          />
        }
        @if (props.writeToken) {
          <TokenAuthor
            category="colors"
            selected={matchingToken}
            tokens={props.tokens ?? []}
            initialValue={color?.hex ?? '#000000'}
            writeToken={props.writeToken}
            tokenMessage={props.tokenMessage}
          />
        }
      </VStack>
    </Popover>
  </HStack>
}
