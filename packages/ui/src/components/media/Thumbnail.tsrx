/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import { useEffect, useRef, useState } from 'octane'
import type { ThumbnailProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { nativeAccessibilityRole, nativeAccessibilityState } from '../../internal/accessibility/native-accessibility'

import { Icon } from './Icon.tsrx'
import { Pressable } from '../actions/Pressable.tsrx'
import { ActivityIndicator } from '../feedback/ActivityIndicator.tsrx'
import { Skeleton } from '../feedback/Skeleton.tsrx'
import { Tooltip } from '../overlays/Tooltip.tsrx'
import { isRenderable } from '../../internal/rendering/is-renderable'

const SIZE = 40

let warnedMissingName = false

/** Thumbnail — square image preview. `isLoading` shows a Skeleton without
 *  `src`, an ActivityIndicator overlay over `src`. Load failure falls back to the
 *  placeholder (NS Image's isLoading→false with no imageSource). On touch
 *  targets the remove button is always visible — there is no hover state. */
export function Thumbnail(props: ThumbnailProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const isLoading = props.isLoading ?? false
  const isDisabled = props.isDisabled ?? false
  const [failed, setFailed] = useState(false)
  const image = useRef<any>(null)
  const hasImage = props.src != null && props.src !== '' && !failed
  const label = props.label ?? props.alt

  if (!warnedMissingName && props.src != null && props.alt == null && props.label == null) {
    warnedMissingName = true
    console.warn(
      '[octane-xplat] Thumbnail: `src` without `alt` or `label` renders an unnamed group — pass `alt=""` for decorative images.',
    )
  }

  // NS Image reports progress via isLoadingChange only; a finished load with
  // no imageSource means the src failed.
  useEffect(() => {
    const view = image.current

    if (!hasImage || !view) {
      return
    }

    setFailed(false)

    const onLoading = () => {
      if (!view.isLoading && !view.imageSource) {
        setFailed(true)
      }
    }

    view.on?.('isLoadingChange', onLoading)
    return () => view.off?.('isLoadingChange', onLoading)
  }, [props.src, hasImage])

  const inner =
    isLoading && props.src == null ? (
      <Skeleton className="vx-thumbnail-skeleton" width={SIZE} height={SIZE} />
    ) : (
      <>
        {hasImage ? (
          <image
            ref={(v: any) => {
              image.current = v
            }}
            src={props.src}
            stretch="aspectFill"
            accessible={props.alt != null}
            accessibilityLabel={props.alt}
            style={{ width: SIZE, height: SIZE }}
          />
        ) : (
          <Icon name="xplat-doc-image" size={20} />
        )}
        @if (isLoading && props.src != null) {
          <masonview
            className="vx-thumbnail-overlay"
            style={mergeStyle(
              { justifyContent: 'center', alignItems: 'center' },
              mergeStyle({ display: 'flex' }, { width: SIZE, height: SIZE }),
            )}
          >
            <ActivityIndicator busy={true} style={{ width: 16, height: 16 }} />
          </masonview>
        }
        @if (isRenderable(props.onRemove)) {
          <masonview
            style={mergeStyle(
              { justifySelf: 'end', alignSelf: 'start' },
              mergeStyle({ display: 'grid' }, { margin: 2, width: 16, height: 16 }),
            )}
          >
            <Pressable
              className={[
                'vx-thumbnail-remove',
                // Touch targets have no hover — 'hover' still shows it.
                props.showRemoveOn !== 'always' && 'vx-thumbnail-remove--touch',
              ]}
              justifyContent="center"
              alignItems="center"
              style={{ borderRadius: 8 }}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Remove"
              disabled={isDisabled}
              onPress={() => props.onRemove?.()}
            >
              <Icon name="xplat-clear" size={10} />
            </Pressable>
          </masonview>
        }
      </>
    )

  const content = (
    <masonview
      ref={cornerSurface.withRef((v: any) => void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props)))}
      id={props.id}
      className={[cornerSurface.className, 'vx-thumbnail', props.className]}
      style={mergeStyle(
        mergeStyle({ display: 'grid' }, { width: SIZE, height: SIZE }),
        props.style,
      )}
      accessible={true}
      accessibilityLabel={label}
      accessibilityRole={nativeAccessibilityRole(isRenderable(props.onPress) ? 'button' : 'image')}
      accessibilityState={nativeAccessibilityState({ disabled: isDisabled })}
      onTap={isRenderable(props.onPress) && !isDisabled ? () => props.onPress?.() : undefined}
    >
      {inner}
    </masonview>
  )

  return props.label != null ? <Tooltip trigger={content} content={props.label} /> : content
}
