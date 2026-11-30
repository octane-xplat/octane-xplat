/** @jsxImportSource @octane-xplat/jsx */
import { useEffect, useRef, useState } from 'octane'
import { Button, HStack, Icon, Popover, Pressable, Text, View, VStack } from '@octane-xplat/ui'
import { DevtoolsSwitch } from '@octane-xplat/devtools/panel'
import type { EditorToken } from '../protocol.ts'
import { FINITE_PROPERTY_VALUES, GLOBAL_VALUES } from './style-choices'
import {
  colorWithAlpha,
  defaultGradient,
  defaultShadow,
  isColorProperty,
  joinBox,
  parseColor,
  parseGradient,
  parseShadows,
  serializeGradient,
  serializeShadows,
  styleShorthand,
} from './style-values'
import {
  TokenAuthor,
  ValueChoices,
  ValueColor,
  ValueText,
  type ChoiceOption,
  type TokenEditing,
  type ValueProps,
} from './ValueEditors.tsrx'

function FiniteStyle(
  props: ValueProps & { property: string; onPreview?: (value: string | null) => void },
) @{
  const entry = FINITE_PROPERTY_VALUES[props.property]
  <ValueChoices
    {...props}
    allowCustom
    options={[
      ...entry.values.map((value) => ({ id: value, label: value, value, group: entry.group })),
      ...GLOBAL_VALUES.map((value) => ({ id: value, label: value, value, group: 'Global' })),
    ]}
  />
}

function PartField(
  props: ValueProps &
    TokenEditing & {
      property: string
      tokens?: readonly EditorToken[]
      onPreview?: (value: string | null) => void
    },
) @{
  <HStack className="panel-editor-line">
    <Text className="panel-editor-part-label">{props.label}</Text>
    @if (isColorProperty(props.property)) {
      <ValueColor {...props} wrapToken />
    } @else if (Object.hasOwn(FINITE_PROPERTY_VALUES, props.property)) {
      <FiniteStyle {...props} />
    } @else {
      <ValueText {...props} />
    }
  </HStack>
}

export function StyleValueEditor(
  props: ValueProps &
    TokenEditing & {
      property: string
      colors: readonly EditorToken[]
      fonts: readonly EditorToken[]
      onPreview?: (value: string | null) => void
    },
) @{
  const anchor = useRef<object | null>(null)
  const [open, setOpen] = useState(false)
  const [linked, setLinked] = useState<readonly number[]>([])
  const [raw, setRaw] = useState(false)
  useEffect(() => {
    if (props.autoOpen && props.property === 'backgroundImage') setOpen(true)
  }, [props.autoOpen, props.property])
  const shorthand = styleShorthand(props.property, props.value)
  const shadow = props.property === 'boxShadow'
  const background = props.property === 'backgroundImage'
  const layers = shadow ? parseShadows(props.value) : undefined
  const gradient = background ? parseGradient(props.value) : undefined
  const previewColor = (value: string) => {
    const match = /^token\(colors\.([^/)]+)(?:\/(\d+(?:\.\d+)?))?\)$/.exec(value)
    const token = props.colors.find(({ name }) => name === (match?.[1] ?? value))
    if (!token) return value
    const color = parseColor(token.value)
    return color
      ? colorWithAlpha(color.hex, match?.[2] ? Math.min(1, Number(match[2]) / 100) : color.alpha)
      : token.value
  }
  const url = /^url\((.*)\)$/s.exec(props.value.trim())?.[1]?.replace(/^(['"])(.*)\1$/s, '$2')
  const backgroundModes: ChoiceOption[] = [
    { id: 'none', value: 'none', label: 'None' },
    { id: 'gradient', value: serializeGradient(defaultGradient), label: 'Linear gradient' },
    { id: 'url', value: 'url("")', label: 'Image URL' },
    { id: 'raw', value: props.value, label: 'Raw value' },
    ...GLOBAL_VALUES.map((value) => ({ id: value, value, label: value, group: 'Global' })),
  ]
  const replaceLayer = (index: number, next: NonNullable<typeof layers>[number]) => {
    if (!layers) return
    props.onChange(serializeShadows(layers.map((layer, i) => (i === index ? next : layer))))
  }
  const moveLayer = (index: number, direction: number) => {
    if (!layers) return
    const next = [...layers]
    const [layer] = next.splice(index, 1)
    next.splice(index + direction, 0, layer)
    props.onChange(serializeShadows(next))
  }

  @if (!props.disabled && (shorthand || layers || background)) {
    <HStack className="panel-compound-trigger">
      <ValueText {...props} />
      <Pressable
        ref={anchor}
        className="panel-compound-expand"
        accessibilityLabel={`${open ? 'Collapse' : 'Expand'} ${props.label}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
      >
        <Icon name={open ? 'xplat-chevron-down' : 'xplat-chevron-right'} size={14} />
      </Pressable>
      <Popover
        anchor={anchor}
        open={open}
        onDismiss={() => setOpen(false)}
        alignment="end"
        className="panel-editor-popover"
      >
        <VStack className="panel-editor-stack">
          <HStack className="panel-editor-header">
            <Text className="panel-editor-part-label">{props.label}</Text>
            <Button label="Done" size="sm" variant="ghost" onPress={() => setOpen(false)} />
          </HStack>
          @if (shorthand) {
            @for (const part of shorthand.parts; index index; key part.label) {
              const compose = (value: string) => {
                const values = shorthand.parts.map((p, i) => {
                  const partner = i >= 2 ? i : i + 2
                  return i === index ||
                    (Math.abs(i - index) === 2 && linked.includes(partner))
                    ? value
                    : p.value
                })
                return shorthand.box ? joinBox(values) : values.filter(Boolean).join(' ')
              }

              <HStack className="panel-editor-line">
                <PartField
                  {...part}
                  tokens={props.colors}
                  writeToken={props.writeToken}
                  tokenMessage={props.tokenMessage}
                  onChange={(value) => props.onChange(compose(value))}
                  onPreview={(value) =>
                    props.onPreview?.(value === null ? null : compose(value))
                  }
                />
                @if (shorthand.box && index >= 2) {
                  <DevtoolsSwitch
                    accessibilityLabel={`Link ${part.label} with opposite side`}
                    value={linked.includes(index)}
                    onChange={(value) => {
                      setLinked(
                        value ? [...linked, index] : linked.filter((i) => i !== index),
                      )
                      if (value)
                        props.onChange(
                          joinBox(
                            shorthand.parts.map((p, i) =>
                              i === index ? shorthand.parts[index - 2].value : p.value,
                            ),
                          ),
                        )
                    }}
                  />
                }
              </HStack>
            }
          } @else if (shadow && layers) {
            <>
              @for (const layer of layers; index index; key index) {
                <VStack className="panel-editor-stack">
                  <HStack className="panel-editor-line">
                    <Text>{`Shadow ${index + 1}`}</Text>
                    <Button
                      label="Move shadow up"
                      icon="xplat-chevron-up"
                      isIconOnly
                      size="sm"
                      variant="ghost"
                      isDisabled={index === 0}
                      onPress={() => moveLayer(index, -1)}
                    />
                    <Button
                      label="Move shadow down"
                      icon="xplat-chevron-down"
                      isIconOnly
                      size="sm"
                      variant="ghost"
                      isDisabled={index === layers.length - 1}
                      onPress={() => moveLayer(index, 1)}
                    />
                    <Button
                      label="Remove shadow"
                      size="sm"
                      variant="ghost"
                      onPress={() =>
                        props.onChange(
                          serializeShadows(layers.filter((_, i) => i !== index)),
                        )
                      }
                    />
                  </HStack>
                  @for (const field of [
                      'x',
                      'y',
                      'blur',
                      'spread',
                      'color',
                    ] as const; key field) {
                    <PartField
                      property={field}
                      label={field}
                      value={layer[field]}
                      tokens={props.colors}
                      writeToken={props.writeToken}
                      tokenMessage={props.tokenMessage}
                      onPreview={(value) =>
                        props.onPreview?.(
                          value === null
                            ? null
                            : serializeShadows(
                                layers.map((item, i) =>
                                  i === index
                                    ? { ...layer, [field]: value }
                                    : item,
                                ),
                              ),
                        )
                      }
                      onChange={(value) =>
                        replaceLayer(index, { ...layer, [field]: value })
                      }
                    />
                  }
                  <DevtoolsSwitch
                    label="Inset"
                    value={layer.inset}
                    onChange={(inset) => replaceLayer(index, { ...layer, inset })}
                  />
                </VStack>
              }
              <Button
                label="Add shadow"
                size="sm"
                variant="ghost"
                onPress={() => props.onChange(serializeShadows([...layers, defaultShadow]))}
              />
            </>
          } @else if (background) {
            <>
              <ValueChoices
                label="Background image type"
                value={
                  raw
                    ? 'Raw value'
                    : gradient
                      ? 'Linear gradient'
                      : url !== undefined
                        ? 'Image URL'
                        : props.value
                }
                options={backgroundModes}
                onChange={props.onChange}
                onPreview={props.onPreview}
                onSelect={(option) => {
                  setRaw(option.id === 'raw')
                  if (option.id !== 'raw') props.onChange(option.value)
                }}
              />
              @if (!raw && gradient) {
                <>
                  <View
                    className="panel-gradient-preview"
                    style={{
                      backgroundImage: serializeGradient({
                        ...gradient,
                        from: {
                          ...gradient.from,
                          color: previewColor(gradient.from.color),
                        },
                        to: { ...gradient.to, color: previewColor(gradient.to.color) },
                      }),
                    }}
                  />
                  <PartField
                    label="Angle"
                    property="gradientAngle"
                    value={gradient.angle}
                    onChange={(angle) =>
                      props.onChange(serializeGradient({ ...gradient, angle }))
                    }
                  />
                  @for (const stop of ['from', 'to'] as const; key stop) {
                    const compose = (color: string) =>
                      serializeGradient({
                        ...gradient,
                        [stop]: { ...gradient[stop], color },
                      })
                    <VStack className="panel-editor-stack">
                      <PartField
                        label={stop === 'from' ? 'From color' : 'To color'}
                        property="color"
                        value={gradient[stop].color}
                        tokens={props.colors}
                        writeToken={props.writeToken}
                        tokenMessage={props.tokenMessage}
                        onChange={(color) => props.onChange(compose(color))}
                        onPreview={(color) =>
                          props.onPreview?.(
                            color === null ? null : compose(color),
                          )
                        }
                      />
                      <PartField
                        label={stop === 'from' ? 'From position' : 'To position'}
                        property="gradientStopPosition"
                        value={gradient[stop].position}
                        onChange={(position) =>
                          props.onChange(
                            serializeGradient({
                              ...gradient,
                              [stop]: { ...gradient[stop], position },
                            }),
                          )
                        }
                      />
                    </VStack>
                  }
                </>
              } @else if (raw) {
                <PartField
                  label="Value"
                  property="backgroundImage"
                  value={props.value}
                  onChange={props.onChange}
                />
              } @else if (url !== undefined) {
                <PartField
                  label="URL"
                  property="url"
                  value={url}
                  onChange={(value) => props.onChange(`url(${JSON.stringify(value)})`)}
                />
              }
            </>
          }
        </VStack>
      </Popover>
    </HStack>
  } @else if (!props.disabled && isColorProperty(props.property)) {
    <ValueColor {...props} tokens={props.colors} />
  } @else if (
    !props.disabled &&
    props.property === 'fontFamily' &&
    (props.fonts.length || props.writeToken)
  ) {
    <ValueChoices
      {...props}
      allowCustom
      options={props.fonts.map(({ name, value }) => ({
        id: name,
        label: name,
        value: name,
        fontFamily: value,
      }))}
      footer={
        props.writeToken && (
          <TokenAuthor
            category="fonts"
            selected={props.fonts.find(({ name }) => name === props.value)}
            tokens={props.fonts}
            initialValue={props.value}
            writeToken={props.writeToken}
            tokenMessage={props.tokenMessage}
          />
        )
      }
    />
  } @else if (!props.disabled && Object.hasOwn(FINITE_PROPERTY_VALUES, props.property)) {
    <FiniteStyle {...props} />
  } @else {
    <ValueText {...props} />
  }
}
