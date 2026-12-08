import type {
  PanelEntry,
  EditorTokens,
  PanelStyleEntry,
  PanelToServer,
  ServerToPanel,
  StyleValue,
  TweakInput,
  TweakValue,
} from '@octane-xplat/tweaks/protocol'

import type { SelectedElement } from '@octane-xplat/devtools/panel'

const file = 'src/Catalog.tsrx'

export const previewElement: SelectedElement = {
  component: 'CatalogCard',
  tag: 'button',
  id: 'add-to-cart',
  classes: ['catalog-card__action', 'button--primary'],
  path: 'main > section#catalog > article.catalog-card > footer > button#add-to-cart',
  styleIds: [`${file}#card`],
}

export type TweaksFixture = {
  receive(message: PanelToServer): ServerToPanel[]
}

export function createTweaksFixture(root: string): TweaksFixture {
  function tweak(
    name: string,
    input: TweakInput,
    value: TweakValue,
    override: TweakValue | null = null,
  ): PanelEntry {
    return {
      id: `${file}#Catalog/${name}`,
      file,
      name,
      group: 'Catalog',
      input,
      value,
      runtimeValue: override ?? value,
      override,
      dirty: override !== null,
      writable: true,
      mountedBy: ['web'],
    }
  }

  const entries = [
    tweak('Page size', { type: 'number', min: 4, max: 32, step: 4 }, 12, 16),
    tweak('Retry limit', { type: 'number', min: 0 }, 3),
    tweak('Show prices', { type: 'boolean' }, true),
    tweak('Heading', { type: 'string' }, 'Catalog'),
    tweak('Accent', { type: 'color' }, '#3564d7'),
    tweak('Sort order', { type: 'select', options: ['Featured', 'Price', 'Newest'] }, 'Featured'),
  ]

  const style: PanelStyleEntry = {
    id: `${file}#card`,
    file,
    kind: 'bamboo',
    line: 24,
    label: 'Catalog card',
    properties: [
      { path: ['padding'], value: 12, editable: true },
      { path: ['margin'], value: '0px 12px', editable: true },
      { path: ['display'], value: 'flex', editable: true },
      { path: ['opacity'], value: 0.95, editable: true },
      { path: ['backgroundColor'], value: 'brand.500', editable: true },
      { path: ['fontFamily'], value: 'body', editable: true },
      { path: ['border'], value: '1px solid #555555', editable: true },
      { path: ['boxShadow'], value: '0px 2px 8px #00000040', editable: true },
      {
        path: ['backgroundImage'],
        value: 'linear-gradient(90deg, #111827 0%, #3b82f6 100%)',
        editable: true,
      },
    ],
    draft: { set: { padding: 16 }, delete: [] },
    dirty: true,
    writable: true,
    mountedBy: ['web'],
    preview: 'live',
  }

  function revertTweak(entry: PanelEntry) {
    entry.override = null
    entry.runtimeValue = entry.value ?? entry.runtimeValue
    entry.dirty = false
  }

  function revertStyle() {
    style.draft = { set: {}, delete: [] }
    style.dirty = false
  }

  function updateStyle(path: string[], value: StyleValue | undefined) {
    const key = path.join('.')
    const saved = style.properties.find((property) => property.path.join('.') === key)

    delete style.draft.set[key]
    style.draft.delete = style.draft.delete.filter((deleted) => deleted !== key)
    if (value === undefined && saved) {
      style.draft.delete.push(key)
    } else if (value !== undefined && value !== saved?.value) {
      style.draft.set[key] = value
    }

    style.dirty = Object.keys(style.draft.set).length > 0 || style.draft.delete.length > 0
  }

  const editorTokens: EditorTokens = {
    canWrite: true,
    colors: [
      { name: 'brand.500', value: '#3564d7' },
      { name: 'accent.500', value: '#cc4a86', writable: true },
    ],
    fonts: [
      { name: 'body', value: 'system-ui' },
      { name: 'mono', value: 'monospace', writable: true },
    ],
  }

  function state(): ServerToPanel {
    return {
      type: 'state',
      server: { name: 'DevTools Preview', root },
      clients: [{ clientId: 'web', label: 'web' }],
      entries,
      styles: [style],
      unmountedDirty: [],
      picking: false,
      editorTokens,
    }
  }

  return {
    receive(message: PanelToServer): ServerToPanel[] {
      switch (message.type) {
        case 'previewTweak':
        case 'previewStyle':
          return []
        case 'editorTokenWrite': {
          const { category, name, value, semantic } = message
          const entries = editorTokens[category]
          const existing = entries.findIndex((entry) => entry.name === name)
          const entry = { name, value, semantic, writable: true }
          if (existing < 0) {
            entries.push(entry)
          } else {
            entries[existing] = entry
          }
          return [state(), { type: 'editorTokenResult', category, name }]
        }
        case 'set': {
          const entry = entries.find(({ id }) => id === message.id)

          if (entry) {
            entry.runtimeValue = message.value
            entry.dirty = message.value !== entry.value
            entry.override = entry.dirty ? message.value : null
          }

          break
        }
        case 'styleSet':
        case 'styleDelete':
          if (message.id === style.id) {
            updateStyle(message.path, message.type === 'styleSet' ? message.value : undefined)
          }

          break
        case 'revert':
          if (message.scope !== 'styles') {
            for (const entry of entries) {
              if (!message.ids || message.ids.includes(entry.id)) {
                revertTweak(entry)
              }
            }
          }

          if (message.scope !== 'tweaks' && (!message.ids || message.ids.includes(style.id))) {
            revertStyle()
          }

          break
        case 'save': {
          const saved = new Set<string>()

          if (message.scope !== 'styles') {
            for (const entry of entries) {
              if (entry.dirty) {
                entry.value = entry.runtimeValue
                revertTweak(entry)
                saved.add(entry.file)
              }
            }
          }

          if (message.scope !== 'tweaks' && style.dirty) {
            const properties = new Map(
              style.properties.map((property) => [property.path.join('.'), property]),
            )

            for (const key of style.draft.delete) {
              properties.delete(key)
            }

            for (const [key, value] of Object.entries(style.draft.set)) {
              properties.set(key, { path: key.split('.'), editable: true, value })
            }

            style.properties = [...properties.values()]
            revertStyle()
            saved.add(style.file)
          }

          return [
            { type: 'saveResult', scope: message.scope, ok: true, saved: [...saved], errors: [] },
            state(),
          ]
        }
        case 'pick':
          return [
            {
              type: 'picked',
              clientId: 'web',
              ids: message.active ? [style.id] : [],
              element: message.active ? previewElement : undefined,
            },
            state(),
          ]
      }

      return [state()]
    },
  }
}
