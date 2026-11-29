/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import type { ThumbnailProps } from '../../props'
import { Icon } from './Icon.macos.tsrx'
import { ActivityIndicator } from '../actions/controls.macos.tsrx'
import { Skeleton } from '../feedback/Skeleton.macos.tsrx'
import { Tooltip } from '../overlays/Tooltip.tsrx'
import { isRenderable } from '../../internal/rendering/is-renderable'

const SIZE = 40

/** Thumbnail — macOS leaf. No image error events on the AppKit host, so a
 *  failed `src` shows an empty frame (documented gap vs the web/native
 *  placeholder fallback). Remove button follows the same hover contract —
 *  the renderer's NSTrackingArea drives it. */
export function Thumbnail(props: ThumbnailProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const isLoading = props.isLoading ?? false
  const isDisabled = props.isDisabled ?? false
  const hasImage = props.src != null && props.src !== ''
  const label = props.label ?? props.alt

  const inner =
    isLoading && props.src == null ? (
      <Skeleton className="vx-thumbnail-skeleton" width={SIZE} height={SIZE} />
    ) : (
      <>
        {hasImage ? (
          <image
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
            className={['vx-thumbnail-remove']}
            style={mergeStyle(
              {
                justifySelf: 'end',
                alignSelf: 'start',
                justifyContent: 'center',
                alignItems: 'center',
              },
              mergeStyle(
                { display: 'flex' },
                {
                  borderRadius: 8,
                  margin: 2,
                  backgroundColor: '#0a0a0a',
                  width: 16,
                  height: 16,
                },
              ),
            )}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Remove"
            onTap={() => {
              if (!isDisabled) {
                props.onRemove?.()
              }
            }}
          >
            <Icon name="xplat-clear" size={10} color="#ffffff" />
          </masonview>
        }
      </>
    )

  const content = (
    <masonview
      ref={cornerSurface.ref}
      id={props.id}
      className={[cornerSurface.className, 'vx-thumbnail', props.className]}
      style={mergeStyle(
        mergeStyle({ display: 'grid' }, { width: SIZE, height: SIZE }),
        props.style,
      )}
      accessible={true}
      accessibilityLabel={label}
      accessibilityRole={isRenderable(props.onPress) ? 'button' : 'image'}
      onTap={isRenderable(props.onPress) && !isDisabled ? () => props.onPress?.() : undefined}
    >
      {inner}
    </masonview>
  )

  return props.label != null ? <Tooltip trigger={content} content={props.label} /> : content
}
