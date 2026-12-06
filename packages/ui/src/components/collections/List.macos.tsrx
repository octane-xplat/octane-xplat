/** @jsxImportSource @octane-xplat/jsx */
import { mergeStyle } from '../../internal/layout/style-merge'
import { useMemo } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import type { ListProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { toChildArray, mapChildren } from '../../internal/rendering/child-array'
import { ListProvider, type ListContextValue } from './list-context'
import { ListItem } from './ListItem.macos.tsrx'

function unwrapChildKey(child: unknown): unknown {
  // Children.map adds a key wrapper, and an authored key can add another.
  while (child && typeof child === 'object' && 'key' in child && 'value' in child) {
    child = child.value
  }

  return child
}

export function List(props: ListProps): unknown @{
  const listStyle = props.listStyle ?? 'none'
  const density = props.density ?? 'balanced'
  const items = toChildArray(props.children)
  const start = props.start ?? 1
  const contextValue: ListContextValue = {
    density,
    hasDividers: props.hasDividers === true,
    listStyle,
    edgeCompensation: props.edgeCompensation,
    start,
  }

  const markerFor = (index: number) =>
    listStyle === 'decimal' ? (
      <label className={['vx-listmarker', 'vx-list-marker--number']} text={`${start + index}.`} />
    ) : listStyle === 'disc' ? (
      <masonview className="vx-listmarker" style={{ display: 'flex' }}>
        <masonview className="vx-listmarker-dot" style={{ display: 'flex' }} />
      </masonview>
    ) : listStyle === 'circle' ? (
      <masonview className="vx-listmarker" style={{ display: 'flex' }}>
        <masonview className="vx-listmarker-circle" style={{ display: 'flex' }} />
      </masonview>
    ) : null

  const forwardedRef = useMemo(
    () =>
      refList((v: any) => {
        if (v) {
          void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props))
        }
      }, props.ref),
    [props.ref, props.ios, props.android, props.web],
  )

  <ListProvider value={contextValue}>
    <masonview
      id={props.id}
      ref={forwardedRef}
      className={[
        'vx-list',
        `vx-list--density-${density}`,
        props.hasDividers && 'vx-list--dividers',
        props.className,
      ]}
      style={mergeStyle({ flexDirection: 'column' }, mergeStyle({ display: 'flex' }, props.style))}
      accessibilityLabel={props.accessibilityLabel}
    >
      @if (props.header != null) {
        <masonview className="vx-list-header">{props.header}</masonview>
      }
      {mapChildren(items, (child, index) => {
        const entry = unwrapChildKey(child)

        // A scoped template (such as @for) can render multiple rows. Keep
        // its owner intact and let its hosts participate in the List layout.
        if (entry && typeof entry === 'object' && !('component' in entry) && !('plan' in entry)) {
          return child
        }

        const hasDivider = contextValue.hasDividers && index < items.length - 1
        const marker = markerFor(index)

        // A direct ListItem owns its decorations and uses the List as its
        // containing block for percentage sizes.
        if (
          entry &&
          typeof entry === 'object' &&
          'component' in entry &&
          entry.component === ListItem
        ) {
          return (
            <ListProvider value={{ ...contextValue, row: { marker, hasDivider } }}>
              {child}
            </ListProvider>
          )
        }

        return (
          <masonview
            className={['vx-list-row', hasDivider && 'vx-list-row--divider']}
            style={{ display: 'flex', flexDirection: 'row', alignItems: 'stretch' }}
          >
            {marker}
            <masonview className="vx-list-content" style={{ flexGrow: 1, minWidth: 0 }}>
              {child}
            </masonview>
          </masonview>
        )
      })}
    </masonview>
  </ListProvider>
}
