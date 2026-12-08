import { Color, type ViewBase } from '@nativescript/core'
// AppKit pins Core imports to one package root. These CSS evaluators are internal to that registry.
/* oxlint-disable xplat/no-ns-deep-import */
import {
  _evaluateCssCalcExpression,
  _evaluateCssVariableExpression,
  _expandCssShorthand,
  _isCssPendingSubstitution,
} from '@nativescript/core/ui/core/properties'
/* oxlint-enable xplat/no-ns-deep-import */

import { normalizeInlineStyle } from '@octane-xplat/css-engine'
import { NSColor } from '@octane-xplat/platform/macos'
import { splitTopLevelCommas } from './css-text'
import { TEXT_STYLE_KEYS } from './formatted-text'

const runProperties = TEXT_STYLE_KEYS.map((name) => ({
  name,
  cssName: name.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase()),
}))

function resolveValue(view: ViewBase, property: string, value: string) {
  const resolved = _evaluateCssVariableExpression(view, property, value)

  return resolved === 'unset' ? resolved : _evaluateCssCalcExpression(resolved)
}

function stylesheetColor(value: Color | string, dark: boolean) {
  if (typeof value === 'string') {
    const match = /^light-dark\(([\s\S]*)\)$/i.exec(value)
    const arms = match && splitTopLevelCommas(match[1])

    if (arms && arms.length !== 2) {
      return undefined
    }

    value = new Color(arms ? arms[dark ? 1 : 0] : value)
  }

  return NSColor.colorWithSRGBRedGreenBlueAlpha(
    value.r / 255,
    value.g / 255,
    value.b / 255,
    value.a / 255,
  )
}

/** Resolve the span's own declarations. The text fold supplies inherited run
 * styles, and Core's matcher supplies selector ordering and media queries. */
export function resolveRunStyle(
  view: ViewBase,
  scope: ViewBase['_styleScope'],
  props: { readonly style?: Record<string, unknown> | null; [key: string]: unknown },
  dark: boolean,
) {
  const declarations = new Map<string, unknown>()

  for (const selector of scope.query(view)) {
    if (selector.dynamic && !selector.match(view)) {
      continue
    }

    selector.ruleset.expandLateShorthands()
    for (const { property, value } of selector.ruleset.declarations) {
      declarations.set(property, value)
    }
  }

  // Start each local custom property at its guaranteed-invalid value. Resolve
  // forward references without letting a cycle fall through to an ancestor.
  const variables = new Map<string, string>()

  for (const [property, value] of declarations) {
    if (property.startsWith('--') && typeof value === 'string') {
      variables.set(property, value)
    }
  }

  for (const [property, value] of Object.entries(props.style ?? {})) {
    if (property.startsWith('--') && value != null) {
      variables.set(property, String(value))
    }
  }

  for (const name of variables.keys()) {
    view.style.setScopedCssVariable(name, 'initial')
  }

  for (let pass = 0; pass < variables.size; pass++) {
    let changed = false

    for (const [name, specified] of variables) {
      const resolved = _evaluateCssVariableExpression(view, name, specified)

      if (resolved !== view.style.getCssVariable(name)) {
        view.style.setScopedCssVariable(name, resolved)
        changed = true
      }
    }

    if (!changed) {
      break
    }
  }

  const style: Record<string, unknown> = {}

  for (const { name, cssName } of runProperties) {
    let value = declarations.get(cssName)

    if (value == null || props.style?.[name] != null || props[name] != null) {
      continue
    }

    try {
      if (_isCssPendingSubstitution(value)) {
        const expanded = _expandCssShorthand(
          value.shorthand,
          resolveValue(view, value.shorthand, value.value),
        )

        value = expanded?.find(([key]) => key === cssName)?.[1]
      }

      if (value instanceof Color) {
        value = stylesheetColor(value, dark)
      } else if (typeof value === 'string') {
        const resolved = resolveValue(view, cssName, value).trim()

        if (['initial', 'default', 'inherit', 'unset', 'revert'].includes(resolved)) {
          continue
        }

        value =
          name === 'color' || name === 'backgroundColor'
            ? stylesheetColor(resolved, dark)
            : normalizeInlineStyle(`${cssName}:${resolved}`)?.[name]
      }

      if (
        name === 'fontSize' &&
        (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
      ) {
        continue
      }

      if (value != null) {
        style[name] = value
      }
    } catch {
      // An invalid stylesheet value leaves the run's inherited/default style.
    }
  }

  return style
}
