/** @jsxImportSource @octane-xplat/jsx */
import { useTranslator } from '../../internal/platform/internationalization'
import { mergeStyle } from '../../internal/layout/style-merge'
import { useEffect, useRef } from 'octane'
import type { SelectViewProps } from './select-view'
import { Pressable } from '../actions/Pressable.tsrx'
import { Icon } from '../media/Icon.tsrx'
import { Popover } from '../overlays/Popover.tsrx'
import { TextInput } from './TextInput.tsrx'
import { FieldProvider } from './field-context'
import { CheckIndicator, CheckboxIndicator } from '../feedback/indicators'
import { useIndicator } from '../feedback/use-indicator.tsrx'
import { nativeAccessibilityRole, nativeAccessibilityState } from '../../internal/accessibility/native-accessibility'

/** Select presentation — resolved finite-list state in, user intents out.
 *  Internal only; consumers use `Select`. */
export function SelectView(props: SelectViewProps): unknown @{
  const translate = useTranslator()
  const anchor = useRef<any>(null)
  const search = useRef<any>(null)
  const didFocus = useRef(false)
  const CheckInd = useIndicator('check') ?? CheckIndicator
  const MultiInd = useIndicator('checkbox') ?? CheckboxIndicator
  const busy = Boolean(props.isLoading || props.pending)
  const blocked = Boolean(props.isDisabled || props.isReadOnly)

  useEffect(() => {
    if (!props.open) {
      didFocus.current = false
    }
  }, [props.open])

  <>
    <Pressable
      corners={props.corners}
      ref={(view: any) => {
        anchor.current = view
      }}
      id={props.id}
      className={[
        'vx-select-trigger',
        props.isDisabled && 'vx-select--disabled',
        props.isReadOnly && 'vx-select--readonly',
        busy && 'vx-select--loading',
        props.className,
      ]}
      style={props.style}
      disabled={props.isDisabled}
      onPress={() => props.onOpenChange(!props.open)}
      accessibilityLabel={
        props.accessibilityLabel ?? props.ariaLabel ?? props.fieldLabel ?? props.label
      }
      accessibilityHint={props.accessibilityHint}
      accessibilityState={{ disabled: props.isDisabled }}
      accessibilityValue={props.triggerText}
    >
      <label
        className={['vx-select-value', !props.selected.length && 'vx-select-placeholder']}
        text={props.triggerText}
      />
      @if (props.hasClear && props.selected.length && !blocked) {
        <Pressable
          className="vx-select-clear"
          disabled={props.pending}
          accessibilityLabel={translate('@astryx.selector.clearLabel')}
          onPress={props.onClear}
        >
          <Icon name="xplat-clear" size={12} />
        </Pressable>
      }
      @if (busy) {
        <label
          className="vx-select-loading"
          text="Loading…"
          accessibilityLiveRegion={'polite'}
        />
      }
      @if (!props.isReadOnly) {
        <Icon name="xplat-chevron-down" className="vx-select-caret" size={14} />
      }
    </Pressable>
    <Popover
      anchor={anchor}
      open={props.open}
      placement={props.placement ?? 'bottom'}
      onDismiss={() => props.onOpenChange(false)}
      className="vx-menu"
    >
      @if (props.searchable) {
        <masonview
          className="vx-select-search-row"
          style={mergeStyle({ flexDirection: 'row' }, { display: 'flex' })}
        >
          <FieldProvider value={null}>
            <TextInput
              id={props.id ? `${props.id}-search` : undefined}
              className="vx-select-search"
              value={props.query}
              placeholder={
                props.searchPlaceholder ?? translate('@astryx.selector.searchPlaceholder')
              }
              accessibilityLabel={translate('@astryx.selector.searchOptions')}
              ref={(handle: any) => {
                search.current = handle
                if (!handle || didFocus.current) {
                  return
                }

                didFocus.current = true
                handle.focus()
              }}
              onChange={props.onQueryChange}
            />
          </FieldProvider>
          @if (props.query) {
            <Pressable
              className="vx-select-search-clear"
              accessibilityLabel="Clear search"
              onPress={() => {
                props.onQueryChange('')
                search.current?.focus?.()
              }}
            >
              <Icon name="xplat-clear" size={12} />
            </Pressable>
          }
        </masonview>
      }
      @if (props.multiple && props.hasSelectAll) {
        <Pressable
          id={props.id ? `${props.id}-select-all` : undefined}
          className="vx-select-all"
          disabled={props.pending || !props.enabled.length}
          accessibilityLabel={`${props.selectAllLabel ?? 'Select all'}, ${props.selectAllState}`}
          onPress={props.onSelectAll}
        >
          <MultiInd state={props.selectAllState} />
          <label text={props.selectAllLabel ?? 'Select all'} />
        </Pressable>
      }
      <label
        className="vx-select-feedback"
        text={props.announcement}
        accessibilityLiveRegion={'polite'}
      />
      <scrollview
        style={{
          height: Math.min(
            props.maxMenuHeight ?? 280,
            Math.max(40, props.shown.length * 56 + props.groups.length * 24),
          ),
        }}
      >
        <masonview
          className="vx-menu-list vx-select-list"
          style={mergeStyle({ flexDirection: 'column' }, { display: 'flex' })}
        >
          @if (!props.shown.length && !busy) {
            <label className="vx-select-empty" text={props.emptyText} />
          }
          @for (const group of props.groups; index gi; key gi) {
            <masonview style={mergeStyle({ flexDirection: 'column' }, { display: 'flex' })}>
              @if (group.heading != null) {
                <label className="vx-select-group" text={group.heading} />
              }
              @for (const option of group.options; key option.value) {
                <masonview
                  id={props.id ? `${props.id}-option-${option.value}` : undefined}
                  className={[
                    'vx-menu-item',
                    'vx-select-option',
                    props.selected.includes(option.value) && 'vx-select-option--on',
                    option.isDisabled && 'vx-menu-item--disabled',
                  ]}
                  onTap={() => props.onPick(option)}
                  accessibilityRole={nativeAccessibilityRole('button')}
                  accessibilityLabel={`${option.label ?? option.value}${option.description ? ', ' + option.description : ''}${props.selected.includes(option.value) ? ', Selected' : ''}${option.isDisabled ? ', Disabled' : ''}`}
                  accessibilityState={nativeAccessibilityState({
                    selected: props.selected.includes(option.value),
                    disabled: option.isDisabled || props.pending,
                  })}
                  style={mergeStyle({ flexDirection: 'row' }, { display: 'flex' })}
                >
                  <masonview className="vx-select-check" style={{ display: 'flex' }}>
                    {props.multiple ? (
                      <MultiInd
                        state={
                          props.selected.includes(option.value)
                            ? 'checked'
                            : 'unchecked'
                        }
                        isDisabled={option.isDisabled}
                      />
                    ) : (
                      <CheckInd
                        state={
                          props.selected.includes(option.value)
                            ? 'checked'
                            : 'unchecked'
                        }
                        isDisabled={option.isDisabled}
                      />
                    )}
                  </masonview>
                  <masonview
                    style={mergeStyle({ flexDirection: 'column' }, { display: 'flex' })}
                  >
                    <label
                      className="vx-menu-item-label"
                      text={option.label ?? option.value}
                    />
                    @if (option.description) {
                      <label
                        className="vx-select-description"
                        text={option.description}
                      />
                    }
                  </masonview>
                </masonview>
              }
            </masonview>
          }
        </masonview>
      </scrollview>
    </Popover>
  </>
}
