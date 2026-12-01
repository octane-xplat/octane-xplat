/** @jsxImportSource @octane-xplat/jsx/dom */
import { expect, it, vi } from 'vitest'
import { createRoot } from 'octane'
import { connectDevtools, type SessionSnapshot } from '@octane-xplat/devtools/client'
import { App, type DevSocket, type DevtoolsServerRecord } from '@octane-xplat/devtools/panel'
import { TweaksPanel, StylesPanel } from '../../../packages/tweaks/src/devtools/Panel.tsrx'

const record: DevtoolsServerRecord = {
  endpoint: 'http://127.0.0.1:5200/rpc',
  instanceId: 'a'.repeat(32),
  devtoolsToken: 'b'.repeat(64),
  appRoot: '/fixture',
}

const ready = { type: 'ready', panel: 'p', backends: [{ channel: 'tweaks', targetId: 'web' }] }

function panelSocket() {
  const sent: { data?: { type: string; scope?: string } }[] = []
  const socket: DevSocket = {
    readyState: 1,
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
    send: (data) => sent.push(JSON.parse(data)),
    close() {},
  }

  const emit = (data: unknown) => socket.onmessage?.({ data: JSON.stringify(data) })

  return { sent, socket: () => socket, emit, isListening: () => socket.onmessage !== null }
}

it('renders separate editors and scopes their save and revert actions', async () => {
  const { sent, socket, emit } = panelSocket()
  const connection = connectDevtools(record, { socket })

  emit(ready)

  const state = {
    type: 'state',
    server: { name: 'fixture', root: '/fixture' },
    clients: [{ clientId: 'c', label: 'web' }],
    entries: [
      {
        id: 'tweak',
        file: 'App.tsx',
        name: 'speed',
        group: null,
        input: { type: 'number' },
        value: 1,
        runtimeValue: 2,
        override: 2,
        dirty: true,
        writable: true,
        mountedBy: ['c'],
      },
    ],
    styles: [
      {
        id: 'style',
        kind: 'inline',
        file: 'App.tsx',
        line: 1,
        label: 'Card',
        properties: [{ path: ['padding'], value: 4, editable: true }],
        writable: true,
        draft: { set: { padding: 8 }, delete: [] },
        dirty: true,
        mountedBy: ['c'],
        preview: 'live',
      },
    ],
    unmountedDirty: [],
    picking: false,
  }

  for (const scope of ['tweaks', 'styles'] as const) {
    sent.length = 0

    const container = document.createElement('div')

    document.body.append(container)

    const root = createRoot(container)

    try {
      root.render(scope === 'tweaks' ? TweaksPanel : StylesPanel, { connection, state: 'live' })
      await vi.waitFor(() => expect(container.querySelector(`#${scope}-panel`)).not.toBeNull())
      await vi.waitFor(() => expect(sent.at(-1)?.data?.type).toBe('hello'))
      emit({ type: 'channel', from: 'backend', channel: 'tweaks', targetId: 'web', data: state })
      if (scope === 'styles') {
        await vi.waitFor(() =>
          expect(container.textContent).toContain('Pick an element to edit its styles.'),
        )

        expect(container.querySelector('[id^="style-input-"]')).toBeNull()
        emit({
          type: 'channel',
          from: 'backend',
          channel: 'tweaks',
          targetId: 'web',
          data: {
            type: 'picked',
            clientId: 'web',
            ids: ['style'],
            element: {
              tag: 'button',
              id: 'cart',
              classes: [],
              path: 'main > button',
              styleIds: ['style'],
            },
          },
        })
      }

      await vi.waitFor(() =>
        expect(container.querySelector('#dirty-count')?.textContent).toBe('1 unsaved change'),
      )

      expect(container.querySelector('#styles\\.section') !== null).toBe(scope === 'styles')
      expect(container.querySelector('#pick') !== null).toBe(scope === 'styles')
      expect(container.textContent?.includes('speed')).toBe(scope === 'tweaks')
      container.querySelector<HTMLElement>('#revert-all')!.click()
      expect(sent.at(-1)?.data).toEqual({ type: 'revert', scope })
      container.querySelector<HTMLElement>('#save')!.click()
      expect(sent.at(-1)?.data).toEqual({ type: 'save', scope })
    } finally {
      root.unmount()
      container.remove()
    }
  }

  connection.close()
})

it('adds the first property from a pending Bamboo source', async () => {
  const { sent, socket, emit } = panelSocket()
  const connection = connectDevtools(record, { socket })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const sendFromBackend = (data: unknown) =>
    emit({ type: 'channel', from: 'backend', channel: 'tweaks', targetId: 'web', data })

  try {
    emit(ready)
    root.render(StylesPanel, { connection, state: 'live' })
    await vi.waitFor(() => expect(sent.at(-1)?.data?.type).toBe('hello'))
    sendFromBackend({
      type: 'state',
      server: { name: 'fixture', root: '/fixture' },
      clients: [{ clientId: 'c', label: 'web' }],
      entries: [],
      styles: [],
      unmountedDirty: [],
      picking: false,
    })
    sendFromBackend({
      type: 'picked',
      clientId: 'c',
      ids: ['new-style'],
      element: { tag: 'p', id: '', classes: [], path: 'main > p', styleIds: ['new-style'] },
    })
    expect(sent.at(-1)?.data).toEqual({ type: 'styleSources', ids: ['new-style'] })
    sendFromBackend({
      type: 'styleSources',
      entries: [
        {
          id: 'new-style',
          kind: 'bamboo',
          file: 'App.tsrx.style.ts',
          line: 4,
          label: 'p',
          properties: [],
          writable: true,
          pendingSource: true,
          draft: { set: {}, delete: [] },
          dirty: false,
          mountedBy: [],
          preview: 'live',
        },
      ],
    })

    const add = () => container.querySelector<HTMLElement>('[aria-label="Add Bamboo property"]')
    await vi.waitFor(() => expect(add()).not.toBeNull())
    add()!.click()
    const padding = () =>
      document.querySelector<HTMLElement>('[role="option"][aria-label="paddingLeft"]')
    await vi.waitFor(() => expect(padding()).not.toBeNull())
    padding()!.click()
    expect(sent.at(-1)?.data).toEqual({
      type: 'styleSet',
      id: 'new-style',
      path: ['paddingLeft'],
      value: '0',
    })
  } finally {
    root.unmount()
    container.remove()
    connection.close()
  }
})

it('resubscribes the open editor when the shared panel gets a new socket', async () => {
  const first = panelSocket()
  const second = panelSocket()
  const container = document.createElement('div')
  const web: SessionSnapshot = {
    sessionId: 'web',
    targetId: 'web',
    appInstanceId: 'web',
    platform: 'web',
    registryRevision: 0,
    state: 'ready',
    ownership: '',
    origin: '',
    readiness: 'ready',
    connectedAt: '',
    disconnectedAt: '',
    channels: [],
  }
  const desktop = {
    ...web,
    sessionId: 'macos',
    targetId: 'macos',
    appInstanceId: 'macos',
    platform: 'macos',
  }
  const plugins = [
    { id: 'styles', title: 'Styles', Panel: StylesPanel },
    { id: 'tweaks', title: 'Tweaks', Panel: TweaksPanel },
  ]

  document.body.append(container)

  const root = createRoot(container)

  try {
    root.render(App, { record, socket: first.socket, plugins })
    await vi.waitFor(() => expect(first.isListening()).toBe(true))
    first.emit({ ...ready, sessions: [web, desktop] })
    await vi.waitFor(() => expect(first.sent.at(-1)?.data?.type).toBe('hello'))

    const tabs = container.querySelectorAll('.dt-nav-items [role="tab"]')

    expect(
      Array.from(tabs)
        .slice(0, 2)
        .map((tab) => tab.getAttribute('data-tab-value')),
    ).toEqual(['tweaks', 'styles'])

    root.render(App, { record, socket: second.socket, plugins, initialTab: 'sessions' })
    await vi.waitFor(() => expect(second.isListening()).toBe(true))
    second.emit({
      ...ready,
      sessions: [{ ...web, sessionId: 'new-web', appInstanceId: 'new-web' }, desktop],
    })
    await vi.waitFor(() => expect(second.sent.at(-1)?.data?.type).toBe('hello'))
    expect(
      container
        .querySelector('.dt-nav-items [role="tab"][aria-selected="true"]')
        ?.getAttribute('data-tab-value'),
    ).toBe('tweaks')
  } finally {
    root.unmount()
    container.remove()
  }
})
