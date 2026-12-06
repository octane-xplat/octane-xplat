import { appKitLayoutFrame, inspectAppKitNode } from './layout-readback.macos.ts'
import type { LayoutInspectionNode } from './layout-inspection.ts'
import {
  inspectMasonLeafPaddingLeft,
  inspectNativeScriptNodes,
  type NativeScriptTextNode,
} from '@octane-xplat/nativescript-octane'
import { NSButton, NSScrollView, NSTextField, NSTextView, NSView } from './types/macos.macos.ts'
import { bindLayoutSurface } from './layout-measure.ts'
import type { LayoutSurface } from './layout-measure.ts'
import type { LayoutIssue, LayoutNode } from './layout-evidence.ts'

export { inspectLayout, measureLayout } from './layout-measure.ts'
export type { LayoutSurface } from './layout-measure.ts'
export type { LayoutRequest, LayoutSnapshot } from './layout-evidence.ts'
export type {
  LayoutEvidence,
  LayoutInspection,
  LayoutInspectionFont,
  LayoutInspectionNode,
  LayoutInspectionPart,
  LayoutInspectionRequest,
  LayoutInspectionRun,
  LayoutStyleValue,
} from './layout-inspection.ts'

/** Bind to a mounted AppKit content view. Selectors match rendered Core view IDs. */
export function createLayoutSurface(source: unknown): LayoutSurface {
  if (!(source instanceof NSView)) {
    throw new TypeError('Expected an AppKit NSView for the layout surface')
  }

  const root = source
  return bindLayoutSurface(({ targets, facets }, inspection) => {
    const window = root.window
    const nodes: Record<string, LayoutNode> = Object.create(null)
    const inspected: Record<string, LayoutInspectionNode> | undefined = inspection
      ? Object.create(null)
      : undefined
    const issues: LayoutIssue[] = []
    if (!window?.contentView) {
      return {
        profile: null,
        nodes,
        issues: [{ code: 'unavailable', message: 'Layout root is detached' }],
      }
    }

    window.contentView.layoutSubtreeIfNeeded()
    const byId = new Map<string, Map<NSView, NonNullable<NativeScriptTextNode['view']>>>()
    for (const node of inspectNativeScriptNodes()) {
      const id = node.props.id
      const core = node.view
      const native = core?.nativeViewProtected
      if (
        !core ||
        typeof id !== 'string' ||
        !(native instanceof NSView) ||
        native === root ||
        !native.isDescendantOf(root)
      ) {
        continue
      }
      let matches = byId.get(id)
      if (!matches) {
        matches = new Map()
        byId.set(id, matches)
      }
      matches.set(native, core)
    }

    for (const [name, selector] of Object.entries(targets)) {
      const matches = byId.get(selector)
      const entry = matches?.entries().next().value
      if (matches?.size !== 1 || !entry) {
        issues.push({
          code: matches?.size ? 'ambiguous' : 'missing',
          node: name,
          message: `Expected one match for ${selector}, found ${matches?.size ?? 0}`,
        })
        continue
      }

      const [native, core] = entry
      // Core and AppKit lay out the alignment rect in the parent's coordinates.
      const rect =
        inspection || facets.includes('frame')
          ? native.superview.convertRectToView(native.alignmentRectForFrame(native.frame), root)
          : undefined

      // A scrollable text control owns the layout box, and its editor owns the text.
      const view =
        native instanceof NSScrollView && native.documentView instanceof NSTextView
          ? native.documentView
          : native
      const frame = rect ? appKitLayoutFrame(rect, root) : undefined
      if (inspected && inspection && frame) {
        inspected[name] = inspectAppKitNode(
          native,
          view,
          root,
          frame,
          core.style,
          inspection.properties.includes('padding-left')
            ? inspectMasonLeafPaddingLeft(core)
            : undefined,
          inspection,
        )
      }
      const field = view instanceof NSTextField
      const editor = view instanceof NSTextView
      const stringValue = field ? view.stringValue : editor ? view.string : undefined
      const fontSize =
        field || editor || view instanceof NSButton ? view.font?.pointSize : undefined
      nodes[name] = {
        selector,
        kind: view.constructor.name,
        reading: {
          frame: facets.includes('frame') ? frame : undefined,
          text: facets.includes('text')
            ? view instanceof NSButton
              ? view.title
              : stringValue
            : undefined,
          value: facets.includes('value') ? stringValue : undefined,
          placeholder:
            facets.includes('placeholder') && field
              ? (view.placeholderString ?? undefined)
              : undefined,
          fontSize: facets.includes('fontSize') && Number.isFinite(fontSize) ? fontSize : undefined,
        },
      }
    }

    const { width, height } = window.contentView.bounds.size
    return {
      profile: {
        renderer: 'nativescript-core/appkit',
        runtime: null,
        contentSize: { width, height },
        scale: window.backingScaleFactor,
      },
      nodes,
      issues,
      inspection: inspected,
    }
  })
}
