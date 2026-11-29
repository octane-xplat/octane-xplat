/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle, styleRecord } from '../../internal/layout/style-merge'
import type { PercentLengthType } from '@nativescript/core'
import { useMemo, useState } from 'octane'
import type { CodeBlockProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { Icon } from '../media/Icon.tsrx'
import { Pressable } from '../actions/Pressable.tsrx'
import { useColorScheme } from '../../theme/colorScheme'
import { mutedColor } from '../../theme/scheme-colors'
import { nativeColor } from '../../theme/native-color'
import { syntaxColor } from '../../markdown/code-tokenizer'
import { useCodeCopy, useTokenLines } from './codeblock-shared.tsrx'
import { splitDiffLines, type DiffLineKind } from './code-diff'

/** Native token color — FormattedString spans take concrete colors, so the
 *  active scheme + per-block `syntaxTheme` resolve to hex strings here. */
function tokenColor(type: string, scheme: 'light' | 'dark', theme?: CodeBlockProps['syntaxTheme']) {
  const color = syntaxColor(type, scheme, theme)

  return color == null ? undefined : nativeColor(color)
}

/** One code line as a native label with a FormattedString of colored spans. */
function NativeCodeLine(props: {
  line: string
  tokens?: readonly { type: string; start: number; end: number }[]
  scheme: 'light' | 'dark'
  theme?: CodeBlockProps['syntaxTheme']
  fontSize: number
  wrap: boolean
}) @{
  const tokens = props.tokens ?? []
  const spans: any[] = []

  if (tokens.length === 0) {
    spans.push(<span text={props.line === '' ? ' ' : props.line} />)
  } else {
    let cursor = 0

    for (const token of tokens) {
      if (token.start > cursor) {
        spans.push(<span text={props.line.slice(cursor, token.start)} />)
      }

      spans.push(
        <span
          style={{ color: tokenColor(token.type, props.scheme, props.theme) }}
          text={props.line.slice(token.start, token.end)}
        />,
      )

      cursor = token.end
    }

    if (cursor < props.line.length) {
      spans.push(<span text={props.line.slice(cursor)} />)
    }
  }

  <label
    className="vx-codeblock-line-text"
    whiteSpace={props.wrap ? 'normal' : 'nowrap'}
    style={{ fontFamily: 'monospace', fontSize: props.fontSize }}
  >
    <formattedstring>{spans}</formattedstring>
  </label>
}

/** CodeBlock — native leaf. Syntax highlighting always takes the span path
 *  (the CSS Custom Highlight API is DOM-only); `width: 'fit-content'` is
 *  inert (GridLayout can't measure max-content for a scrolling code block,
 *  so the block fills its parent width). `maxHeight` wraps the body in a
 *  vertical ScrollView; unwrapped long lines clip rather than scroll
 *  horizontally (documented limitation — NS ScrollView is single-axis). */
export function CodeBlock(props: CodeBlockProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const scheme = useColorScheme()
  const language = props.language ?? 'plaintext'
  const hasLanguageLabel = props.hasLanguageLabel ?? true
  const hasLineNumbers = props.hasLineNumbers ?? false
  const hasCopyButton = props.hasCopyButton ?? true
  const isWrapped = props.isWrapped ?? false
  const isCollapsible = props.isCollapsible ?? false
  const collapsibleThreshold = props.collapsibleThreshold ?? 10
  const size = props.size ?? 'md'
  const container = props.container ?? 'card'
  const fontSize = size === 'sm' ? 12 : 14

  const isDiff = props.isDiff ?? false
  const lines = useMemo(() => {
    const l = props.code.split('\n')

    if (l.length > 1 && l[l.length - 1] === '') {
      l.pop()
    }

    return l
  }, [props.code])

  const diff = useMemo(() => (isDiff ? splitDiffLines(lines) : null), [isDiff, lines])
  const tokenLines = useTokenLines(
    diff ? diff.content.join('\n') : props.code,
    language,
    props.tokenizer,
  )

  const { copy, copied } = useCodeCopy(props.code, props.onCopy)
  const highlighted = useMemo(() => new Set(props.highlightLines ?? []), [props.highlightLines])

  // Plain text carries no label: the header exists for a title or a
  // language (a diff always names its layer). Matches the 0.7.4 reference.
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
        const diffKind: DiffLineKind | undefined = diff?.kinds[i]
        const tint =
          diffKind === 'added'
            ? scheme === 'dark'
              ? '#0B991F3F'
              : '#0B991F33'
            : diffKind === 'removed'
              ? scheme === 'dark'
                ? '#F5394F3F'
                : '#E3193B33'
              : diffKind === 'header'
                ? scheme === 'dark'
                  ? '#1111127F'
                  : '#0536590C'
                : undefined

        const markerColor =
          diffKind === 'added'
            ? scheme === 'dark'
              ? '#A5F690'
              : '#09441F'
            : diffKind === 'removed'
              ? scheme === 'dark'
                ? '#FFB2B8'
                : '#7B0210'
              : mutedColor(scheme)

        return (
          <masonview
            key={lineNo}
            className={[
              'vx-codeblock-line',
              isHl && 'vx-codeblock-line--highlighted',
              diffKind != null && diffKind !== 'context' && `vx-codeblock-line--diff-${diffKind}`,
            ]}
            style={mergeStyle(
              { flexDirection: 'row' },
              mergeStyle(
                { display: 'flex' },
                isHl
                  ? { backgroundColor: nativeColor(scheme === 'dark' ? '#2e2e2e' : '#f0f0f0') }
                  : tint != null
                    ? { backgroundColor: nativeColor(tint) }
                    : undefined,
              ),
            )}
          >
            @if (hasLineNumbers) {
              <label
                className="vx-codeblock-gutter"
                text={String(lineNo)}
                whiteSpace="nowrap"
                textAlignment="right"
                style={{
                  fontFamily: 'monospace',
                  fontSize,
                  color: nativeColor(mutedColor(scheme)),
                  width: 32,
                  paddingRight: 8,
                }}
              />
            }
            @if (diff != null) {
              <label
                className="vx-codeblock-diff-marker"
                text={diff.glyphs[i] || ' '}
                whiteSpace="nowrap"
                style={{
                  fontFamily: 'monospace',
                  fontSize,
                  color: nativeColor(markerColor),
                  paddingRight: 8,
                }}
              />
            }
            <NativeCodeLine
              line={diff != null ? (diffKind === 'header' ? line : diff.content[i]) : line}
              tokens={diffKind === 'header' ? [] : tokenLines[i]}
              scheme={scheme}
              theme={props.syntaxTheme}
              fontSize={fontSize}
              wrap={isWrapped}
            />
          </masonview>
        )
      })}
    </masonview>
  )

  <masonview
    ref={cornerSurface.withRef((v: any) => void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props)))}
    id={props.id}
    className={[
      cornerSurface.className,
      'vx-codeblock',
      `vx-codeblock--${container}`,
      `vx-codeblock--${size}`,
      collapsed && 'vx-codeblock--collapsed',
      props.className,
    ]}
    style={mergeStyle({ display: 'flex' }, { ...styleRecord(props.style) })}
  >
    {hasHeader ? (
      <masonview
        className="vx-codeblock-header"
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
              className="vx-codeblock-title"
              whiteSpace="nowrap"
              style={{ fontSize, fontWeight: 600 }}
            >
              {props.title}
            </label>
          ) : null}
          {languageLabel != null ? (
            <label
              className="vx-codeblock-lang"
              whiteSpace="nowrap"
              style={{ fontSize: fontSize - 1, color: nativeColor(mutedColor(scheme)) }}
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
              className="vx-codeblock-copy"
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
              className="vx-codeblock-collapse"
              accessibilityRole="button"
              accessibilityLabel={isExpanded ? 'Collapse code' : 'Expand code'}
              accessibilityState={{ checked: isExpanded }}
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
        className="vx-codeblock-copy"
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
