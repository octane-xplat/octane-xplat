import type { SelectedElement } from '@octane-xplat/devtools/client'

export const TWEAKS_PROTOCOL_VERSION = 5
// v5 rides the devtools hub: apps openDevChannel('tweaks', 5) and the Vite
// plugin's backend connectDevBackend('tweaks'). No standalone socket, path,
// or token — the hub owns identity (session ids) and panel routing.

export type TweakValue = number | string | boolean

export type TweakInput =
  | { type: 'number'; min?: number; max?: number; step?: number }
  | { type: 'boolean' }
  | { type: 'string' }
  | { type: 'color' } // hex string
  | { type: 'select'; options: readonly (string | number)[] }

export interface TweakOptions {
  name?: string
  group?: string
  input?: TweakInput
}

export interface TweakEntry {
  id: string // `${posixFileRelativeToViteRoot}#${group ? group + '/' : ''}${name}`
  file: string // posix, relative to Vite root
  name: string
  group: string | null
  input: TweakInput // explicit, else inferred
  value: TweakValue | null // current SOURCE literal; null when the value arg isn't a literal
  writable: boolean
  reason?: string // why not writable
}

export interface PanelEntry extends TweakEntry {
  runtimeValue: TweakValue // value reported by the first mounting client
  override: TweakValue | null // what apps currently receive
  dirty: boolean // override !== null && override !== value
  mountedBy: string[] // clientIds
}

export type AppToServer =
  | { type: 'mount'; mounts: { id: string; value: TweakValue }[] }
  | { type: 'unmount'; ids: string[] }
  // Click-to-pick result: mounted style-site ids under the pointer,
  // innermost element first. No element means the pick was cancelled.
  | { type: 'picked'; ids: string[]; element?: SelectedElement }

export type ServerToApp =
  | {
      type: 'values'
      values: Record<string, TweakValue>
      styles?: ServerToAppStyles
    }
  | { type: 'pick'; active: boolean }

/** Which editor owns an operation. Omit scope to operate on both editors. */
export type EditorScope = 'tweaks' | 'styles'

export interface EditorToken {
  name: string
  value: string
  writable?: boolean
  semantic?: boolean
}

export interface EditorTokens {
  colors: EditorToken[]
  fonts: EditorToken[]
  canWrite?: boolean
}

export interface EditorTokenWrite {
  type: 'editorTokenWrite'
  category: 'colors' | 'fonts'
  name: string
  value: string
  semantic: boolean
}

export type EditorPreview =
  | { type: 'previewTweak'; session: string; id: string; value: TweakValue | null }
  | { type: 'previewStyle'; session: string; id: string; path: string[]; value: StyleValue | null }

export type PanelToServer =
  // First message a panel sends: the backend answers with a `state` frame
  // to that panel only.
  | { type: 'hello' }
  | { type: 'styleSources'; ids: string[] }
  | { type: 'set'; id: string; value: TweakValue }
  | EditorPreview
  | EditorTokenWrite
  | { type: 'styleSet'; id: string; path: string[]; value: StyleValue }
  | { type: 'styleDelete'; id: string; path: string[] }
  | { type: 'revert'; scope?: EditorScope; ids?: string[] } // omitted ids = all dirty in scope
  | { type: 'save'; scope?: EditorScope }
  // Ask the server to compute what `save` would write right now — same plan,
  // nothing written. Answered with a `savePreview` message.
  | { type: 'savePreview'; scope?: EditorScope }
  | { type: 'pick'; active: boolean }

export interface UnmountedDirtyEntry {
  id: string
  kind: 'tweak' | 'style'
  file: string
  name: string
  group: string | null
  override: TweakValue
  value: TweakValue | null
}

// -- Styles ----------------------------------------------------------------
export type StyleValue = string | number
export interface StyleProperty {
  path: string[]
  value: StyleValue | null
  editable: boolean
}

export interface StyleEntry {
  id: string
  kind: 'bamboo' | 'inline'
  file: string
  line: number
  label: string
  properties: StyleProperty[]
  pendingSource?: true
  writable: boolean
  reason?: string
}

export interface StyleDraft {
  set: Record<string, StyleValue>
  delete: string[] // keys = path.join('.')
}

export interface PanelStyleEntry extends StyleEntry {
  draft: StyleDraft
  dirty: boolean
  mountedBy: string[]
  preview: 'live' | 'unavailable'
}

export type ServerToAppStyles = Record<
  string,
  | { kind: 'inline'; set: Record<string, StyleValue>; delete: string[] }
  | { kind: 'bamboo'; className: string; css: string }
>

export type ServerToPanel =
  | { type: 'styleSources'; entries: PanelStyleEntry[] }
  | {
      type: 'editorTokenResult'
      category: EditorTokenWrite['category']
      name: string
      error?: string
    }
  | {
      type: 'state'
      server: { name: string; root: string }
      clients: { clientId: string; label: string }[]
      entries: PanelEntry[] // ONLY entries with ≥1 mounting client
      // Dirty overrides whose component is currently unmounted — Save still
      // writes these, so panels must show them.
      unmountedDirty: UnmountedDirtyEntry[]
      // Mounted style sites only (bamboo + inline).
      styles: PanelStyleEntry[]
      // A click-to-pick is in progress on connected apps.
      picking: boolean
      editorTokens?: EditorTokens
    }
  | {
      type: 'saveResult'
      scope?: EditorScope
      ok: boolean
      saved: string[]
      errors: { id?: string; file: string; message: string }[]
    }
  | {
      type: 'savePreview'
      scope?: EditorScope
      // Per file that would change: a unified-diff body (@@ hunks with
      // ' '/'-'/'+' lines) computed from the same plan Save applies.
      files: { file: string; diff: string }[]
      // Diff payload was capped; Save still applies every change.
      truncated: boolean
      errors: { id?: string; file: string; message: string }[]
    }
  | { type: 'picked'; clientId: string; ids: string[]; element?: SelectedElement }
