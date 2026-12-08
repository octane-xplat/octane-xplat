import { View, type ViewBase } from '@nativescript/core'
import { normalizeInlineStyle } from '@octane-xplat/css-engine'
import type {
  NativeScriptHostBoundary,
  NativeScriptTextNode,
} from '@octane-xplat/nativescript-octane'
import {
  NSButton,
  NSControl,
  NSScrollView,
  NSTextField,
  NSTextView,
} from '@octane-xplat/platform/macos'
import { resolveFont } from './fonts'
import {
  composeAttributedText,
  validateTextStyle,
  type FormattedTextNode,
  type TextLinkRun,
} from './formatted-text'
import { syncHeadingAccessibility } from './heading-accessibility'
import { nativeColor } from './native-colors'
import { resolveRunStyle } from './nativescript-run-style.macos'
import {
  releaseNativeScriptTextLinks,
  syncNativeScriptTextLinks,
} from './nativescript-text-links.macos'
import { rendererFormattedTextOwners } from './text-run-ownership.macos'

const textHosts = new Set(['label', 'button', 'textfield', 'textview', 'searchbar'])

function validateChild(parent: string | undefined, child: string) {
  if (parent === 'formattedstring' && child !== 'span') {
    throw new Error('AppKit <formattedstring> accepts only span children')
  }
  if (parent === 'span' && child !== 'span' && child !== '#text') {
    throw new Error('AppKit <span> accepts only span or text children')
  }
  if (child === 'formattedstring' && !textHosts.has(parent ?? '')) {
    throw new Error('AppKit <formattedstring> requires a text-bearing parent')
  }
  if (parent === 'searchbar' && child !== 'formattedstring') {
    throw new Error('AppKit <searchbar> cannot contain children other than formattedstring')
  }
  if (
    child === 'span' &&
    parent !== 'span' &&
    parent !== 'formattedstring' &&
    !textHosts.has(parent ?? '')
  ) {
    throw new Error('AppKit <span> requires a text-bearing parent')
  }
}

function runProps(props: Readonly<Record<string, unknown>>) {
  return { ...props, style: normalizeInlineStyle(props.style) }
}

function validateProps(type: string, props: Readonly<Record<string, unknown>>) {
  if (type === 'span' || type === 'formattedstring') {
    validateTextStyle(runProps(props), nativeColor)
  }
}

function formattedRun(
  node: NativeScriptTextNode,
  parent: ViewBase,
  scope: ViewBase['_styleScope'],
  dark: boolean,
): FormattedTextNode {
  const props = runProps(node.props)
  const source = node.view

  if (!source) {
    return { type: node.type, text: node.text, props, children: [] }
  }

  const eventName = source.hasListeners('linkTap') ? 'linkTap' : 'tap'

  if (node.type === 'span' && source.hasListeners(eventName)) {
    Object.assign(props, {
      onLinkTap() {
        source.notify({ eventName, object: source })
      },
    })
  }

  // Core never attaches these viewless runs. Supply selector and variable
  // ancestry while resolving them without entering Core's view lifecycle.
  const previousParent = source.parent

  source.parent = parent
  try {
    return {
      type: node.type,
      text: node.text,
      props,
      computedStyle: scope ? resolveRunStyle(source, scope, props, dark) : undefined,
      children: node.children.map((child) => formattedRun(child, source, scope, dark)),
    }
  } finally {
    source.style.resetScopedCssVariables()
    source.parent = previousParent
  }
}

function plainText(node: NativeScriptTextNode) {
  const children = node.children.filter((child) => child.type === '#text')
  return children.length
    ? children.map((child) => child.text).join('')
    : String(node.props.text ?? '')
}

function sync(node: NativeScriptTextNode): boolean {
  if (!textHosts.has(node.type) || !(node.view instanceof View)) {
    return false
  }
  const native = node.view.nativeViewProtected
  const control = native instanceof NSScrollView ? native.documentView : native
  if (!(control instanceof NSControl || control instanceof NSTextView)) {
    return false
  }

  const rich = node.children.some(
    (child) => child.type === 'span' || child.type === 'formattedstring',
  )
  const links: TextLinkRun[] = []
  if (rich) {
    const owner = node.view
    const dark =
      control.effectiveAppearance?.bestMatchFromAppearancesWithNames([
        'NSAppearanceNameAqua',
        'NSAppearanceNameDarkAqua',
      ]) === 'NSAppearanceNameDarkAqua'

    const attributed = composeAttributedText(
      node.children.map((child) => formattedRun(child, owner, owner._styleScope, dark)),
      control,
      node.props,
      resolveFont,
      nativeColor,
      {
        fontFamily: node.view.style.fontFamily,
        fontSize: control.font?.pointSize ?? (node.type === 'label' ? 16 : 14),
        fontWeight: node.view.style.fontWeight,
        color:
          control instanceof NSTextField || control instanceof NSTextView
            ? control.textColor
            : undefined,
        letterSpacing: node.view.style.letterSpacing,
        lineHeight: node.view.style.lineHeight,
      },
      links,
    )
    if (control instanceof NSButton) {
      control.attributedTitle = attributed
    } else if (control instanceof NSTextView) {
      control.textStorage.setAttributedString(attributed)
    } else {
      control.attributedStringValue = attributed
    }
    rendererFormattedTextOwners.add(node.view)
  } else if (rendererFormattedTextOwners.delete(node.view)) {
    const text = plainText(node)
    if (control instanceof NSButton) {
      control.title = text
    } else if (control instanceof NSTextView) {
      control.string = text
    } else {
      control.stringValue = text
      Reflect.get(node.view, '_applyLetterSpacing')?.call(node.view)
      if (node.type === 'label') {
        Reflect.get(node.view, '_applyLineHeight')?.call(node.view)
      }
    }
  } else {
    return false
  }

  if (node.type === 'label' && control instanceof NSTextField) {
    syncHeadingAccessibility(control, node.props)
    syncNativeScriptTextLinks(node.view, control, links)
  }
  control.invalidateIntrinsicContentSize()
  node.view.requestLayout()
  return true
}

export const appKitFormattedText: NonNullable<NativeScriptHostBoundary['formattedText']> = {
  validateChild,
  validateProps,
  sync,
  release(view) {
    if (view instanceof View) {
      rendererFormattedTextOwners.delete(view)
      releaseNativeScriptTextLinks(view)
    }
  },
}
