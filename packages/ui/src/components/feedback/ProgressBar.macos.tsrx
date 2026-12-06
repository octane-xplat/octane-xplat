/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import type { ProgressBarProps } from '../../props'
import { useThemeScheme } from '../../theme/theme-scheme.macos'
import { mutedColor, textColor } from '../../theme/scheme-colors'

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/** AppKit progress uses the renderer keyframe path for unknown progress;
 * reduced-motion rules retain a steady fill. Native playback is unqualified. */
export function ProgressBar(props: ProgressBarProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const scheme = useThemeScheme()
  const max = Math.max(props.max ?? 100, 1e-9)
  const isIndeterminate = props.isIndeterminate ?? false
  const value = clamp(props.value ?? 0, 0, max)
  const pct = (value / max) * 100
  const formatValueLabel =
    props.formatValueLabel ?? ((v: number, m: number) => `${Math.round((v / m) * 100)}%`)

  const valueText = isIndeterminate ? '' : formatValueLabel(value, max)
  const isDisabled = props.isDisabled ?? false
  const isLabelHidden = props.isLabelHidden ?? false
  const hasValueLabel = props.hasValueLabel ?? false
  const variant = props.variant ?? 'accent'
  const marks = isIndeterminate ? [] : (props.marks ?? [])
  const showHead = !isLabelHidden || (!isIndeterminate && hasValueLabel)

  <masonview
    ref={cornerSurface.withRef(props.ref)}
    id={props.id}
    className={[cornerSurface.className, 'vx-progressbar', `vx-progressbar--${variant}`, props.className]}
    style={mergeStyle(
      { display: 'flex', flexDirection: 'column', ...(isDisabled ? { opacity: 0.38 } : {}) },
      props.style,
    )}
    accessible={props.accessible}
    accessibilityRole={props.accessible === false ? undefined : 'progressbar'}
    accessibilityLabel={props.accessibilityLabel ?? props.label}
    accessibilityHint={props.accessibilityHint}
    accessibilityState={{ disabled: isDisabled, busy: isIndeterminate }}
    accessibilityValue={isIndeterminate ? undefined : (props.accessibilityValue ?? String(value))}
    accessibilityMinValue={isIndeterminate ? undefined : 0}
    accessibilityMaxValue={isIndeterminate ? undefined : max}
    accessibilityValueDescription={isIndeterminate ? 'In progress' : valueText}
  >
    {showHead ? (
      <masonview
        className="vx-progressbar-head"
        style={mergeStyle(
          { flexDirection: 'row', justifyContent: 'space-between' },
          { display: 'flex' },
        )}
      >
        <label
          className="vx-progressbar-label"
          whiteSpace="nowrap"
          style={{ color: textColor(scheme), fontSize: 13 }}
        >
          {isLabelHidden ? ' ' : props.label}
        </label>
        {!isIndeterminate && hasValueLabel ? (
          <label
            className="vx-progressbar-value"
            whiteSpace="nowrap"
            style={{ color: mutedColor(scheme), fontSize: 13 }}
          >
            {valueText}
          </label>
        ) : null}
      </masonview>
    ) : null}
    <masonview
      className={['vx-progressbar-track', scheme === 'dark' && 'vx-progressbar-track--appkit-dark']}
      style={mergeStyle(
        { display: 'grid' },
        {
          overflow: 'hidden',
          borderRadius: 4,
          height: 8,
        },
      )}
    >
      <masonview
        style={mergeStyle(
          { display: 'flex' },
          {
            borderRadius: 4,
            justifySelf: 'start',
            width: isIndeterminate ? '40%' : `${pct}%`,
          },
        )}
        className={[
          'vx-progressbar-fill',
          'vx-progressbar-fill--appkit',
          scheme === 'dark' && 'vx-progressbar-fill--appkit-dark',
          `vx-progressbar-fill--${variant}`,
          isIndeterminate && 'vx-progressbar-fill--indeterminate',
        ]}
      />
      {marks.map((mark) => {
        const markPct = clamp(mark.value, 0, max) / max

        return (
          <masonview
            key={mark.value}
            style={{ display: 'grid', gridTemplateColumns: `${markPct}fr auto ${1 - markPct}fr` }}
          >
            <masonview
              style={mergeStyle(
                { display: 'flex' },
                { backgroundColor: mutedColor(scheme), gridColumn: '2' },
              )}
              className="vx-progressbar-mark"
              accessibilityLabel={mark.label}
            />
          </masonview>
        )
      })}
    </masonview>
  </masonview>
}
