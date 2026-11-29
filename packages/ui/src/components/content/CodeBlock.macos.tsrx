/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle, styleRecord } from '../../internal/layout/style-merge'
import type { PercentLengthType } from '@nativescript/core'
import { useMemo, useState } from 'octane'
import type { CodeBlockProps } from '../../props'
import { Icon } from '../media/Icon.macos.tsrx'
import { Pressable } from '../actions/Pressable.macos.tsrx'
import { getColorScheme } from '../../theme/colorScheme.macos'
import { mutedColor, textColor } from '../../theme/scheme-colors'
import { useCodeCopy, useTokenLines } from './codeblock-shared.tsrx'
import { syntaxColor } from '../../markdown/code-tokenizer'

/** CodeBlock — macOS leaf. The AppKit host's label doesn't compose
 *  FormattedString spans, so per-token coloring renders as a single-color
 *  mono line unless the token map supplies a concrete override (documented
 *  coverage gap: fine-grained syntax colors are web/mobile only). */
export function CodeBlock(props: CodeBlockProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const scheme = getColorScheme()
  const language = props.language ?? 'plaintext'
  const hasLanguageLabel = props.hasLanguageLabel ?? true
  const hasLineNumbers = props.hasLineNumbers ?? false
  const hasCopyButton = props.hasCopyButton ?? true
  const isCollapsible = props.isCollapsible ?? false
  const collapsibleThreshold = props.collapsibleThreshold ?? 10
  const size = props.size ?? 'md'
  const container = props.container ?? 'card'
  const fontSize = size === 'sm' ? 12 : 14

  const lines = useMemo(() => props.code.split('\n'), [props.code])

  useTokenLines(props.code, language, props.tokenizer)

  const { copy, copied } = useCodeCopy(props.code, props.onCopy)
  const highlighted = useMemo(() => new Set(props.highlightLines ?? []), [props.highlightLines])

  // Plain text carries no label: the header exists for a title or a
  // language (a diff always names its layer). Matches the 0.7.4 reference.
  const isDiff = props.isDiff ?? false
  const languageLabel = !hasLanguageLabel
    ? null
    : isDiff
      ? language === 'plaintext'
        ? 'diff'
        : `${language} diff`
      : language !== 'plaintext'
        ? language
        : null

  const hasHeader = props.title != null || languageLabel != null
  // A collapsed body must never outlive the visible header that controls it.
  const canCollapse = hasHeader && isCollapsible && lines.length >= collapsibleThreshold
  const [isExpanded, setIsExpanded] = useState(false)
  const collapsed = canCollapse && !isExpanded

  const body = (
    <masonview
      className="vx-codeblock-body"
      style={mergeStyle(
        { flexDirection: 'column' },
        mergeStyle(
          { display: 'flex' },
          { paddingTop: 12, paddingBottom: 12, paddingLeft: 16, paddingRight: 16 },
        ),
      )}
    >
      {lines.map((line, i) => {
        const lineNo = i + 1
        const isHl = highlighted.has(lineNo)

        return (
          <masonview
            key={lineNo}
            style={mergeStyle(
              { flexDirection: 'row' },
              mergeStyle(
                { display: 'flex' },
                isHl ? { backgroundColor: scheme === 'dark' ? '#2e2e2e' : '#f0f0f0' } : undefined,
              ),
            )}
          >
            @if (hasLineNumbers) {
              <label
                text={String(lineNo)}
                whiteSpace="nowrap"
                style={{
                  fontFamily: 'ui-monospace',
                  fontSize,
                  color: mutedColor(scheme),
                  width: 32,
                  textAlign: 'right',
                  paddingRight: 8,
                }}
              />
            }
            <label
              text={line === '' ? ' ' : line}
              whiteSpace={props.isWrapped ? 'normal' : 'nowrap'}
              style={{ fontFamily: 'ui-monospace', fontSize, color: textColor(scheme) }}
            />
          </masonview>
        )
      })}
    </masonview>
  )

  <masonview
    ref={cornerSurface.ref}
    id={props.id}
    className={[cornerSurface.className, 'vx-codeblock', `vx-codeblock--${container}`, props.className]}
    style={mergeStyle(
      { flexDirection: 'column' },
      mergeStyle({ display: 'flex' }, { flexDirection: 'column', ...styleRecord(props.style) }),
    )}
  >
    {hasHeader ? (
      <masonview
        style={mergeStyle(
          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
          mergeStyle(
            { display: 'flex' },
            { paddingTop: 6, paddingBottom: 6, paddingLeft: 12, paddingRight: 12 },
          ),
        )}
      >
        <masonview
          style={mergeStyle(
            { flexDirection: 'row', alignItems: 'center' },
            mergeStyle({ display: 'flex' }, { gap: 8 }),
          )}
        >
          {props.title != null ? (
            <label
              whiteSpace="nowrap"
              style={{ fontSize, fontWeight: 600, color: textColor(scheme) }}
            >
              {props.title}
            </label>
          ) : null}
          {languageLabel != null ? (
            <label
              whiteSpace="nowrap"
              style={{ fontSize: fontSize - 1, color: mutedColor(scheme) }}
            >
              {languageLabel}
            </label>
          ) : null}
        </masonview>
        <masonview
          style={mergeStyle(
            { flexDirection: 'row', alignItems: 'center' },
            mergeStyle({ display: 'flex' }, { gap: 4 }),
          )}
        >
          {hasCopyButton ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copied ? 'Copied' : 'Copy code'}
              onPress={copy}
              style={{ padding: 4 }}
            >
              <Icon name={copied ? 'xplat-check' : 'xplat-copy'} size={14} />
            </Pressable>
          ) : null}
          {canCollapse ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isExpanded ? 'Collapse code' : 'Expand code'}
              onPress={() => setIsExpanded((v) => !v)}
              style={{ padding: 4 }}
            >
              <Icon name={isExpanded ? 'xplat-chevron-up' : 'xplat-chevron-down'} size={14} />
            </Pressable>
          ) : null}
        </masonview>
      </masonview>
    ) : null}
    {collapsed ? null : props.maxHeight != null ? (
      <scrollview style={{ height: props.maxHeight }}>{body}</scrollview>
    ) : (
      body
    )}
    {!hasHeader && hasCopyButton ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copied ? 'Copied' : 'Copy code'}
        onPress={copy}
        style={{ padding: 4, alignSelf: 'flex-end' }}
      >
        <Icon name={copied ? 'xplat-check' : 'xplat-copy'} size={14} />
      </Pressable>
    ) : null}
  </masonview>
}
