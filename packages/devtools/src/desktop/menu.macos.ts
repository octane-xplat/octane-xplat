import { appMenu, type AppMenuSubmenu } from '@octane-xplat/app-menu'
import { NSWindowCollectionBehavior, type NSWindow } from '@octane-xplat/platform/macos'
import type { DevtoolsCommand, RegisterDevtoolsCommand } from '../panel/props.ts'

export type DevtoolsMenu = ReturnType<typeof installDevtoolsMenu>

export function installDevtoolsMenu(window: NSWindow) {
  window.collectionBehavior |= NSWindowCollectionBehavior.FullScreenPrimary
  const commands = new Map<DevtoolsCommand, () => void>()

  function menus(): readonly AppMenuSubmenu[] {
    return [
      {
        type: 'submenu',
        key: 'file',
        label: 'File',
        items: [
          {
            type: 'action',
            key: 'save',
            label: 'Save to Source',
            accelerator: 'Mod+S',
            isDisabled: !commands.has('save'),
            onSelect: () => commands.get('save')?.(),
          },
          { type: 'separator', key: 'window' },
          { type: 'role', key: 'close', role: 'close' },
        ],
      },
      {
        type: 'submenu',
        key: 'edit',
        label: 'Edit',
        items: [
          { type: 'role', key: 'undo', role: 'undo' },
          { type: 'role', key: 'redo', role: 'redo' },
          { type: 'separator', key: 'clipboard' },
          { type: 'role', key: 'cut', role: 'cut' },
          { type: 'role', key: 'copy', role: 'copy' },
          { type: 'role', key: 'paste', role: 'paste' },
          { type: 'role', key: 'select-all', role: 'selectAll' },
          { type: 'separator', key: 'search' },
          {
            type: 'action',
            key: 'find',
            label: 'Find in Logs',
            accelerator: 'Mod+F',
            isDisabled: !commands.has('find'),
            onSelect: () => commands.get('find')?.(),
          },
        ],
      },
      {
        type: 'submenu',
        key: 'view',
        label: 'View',
        items: [
          {
            type: 'action',
            key: 'full-screen',
            label: 'Toggle Full Screen',
            accelerator: 'Ctrl+Mod+F',
            onSelect: () => window.toggleFullScreen(null),
          },
        ],
      },
      {
        type: 'submenu',
        key: 'window',
        label: 'Window',
        items: [{ type: 'role', key: 'minimize', role: 'minimize' }],
      },
    ]
  }

  const handle = appMenu.install(menus())
  const registerCommand: RegisterDevtoolsCommand = (command, run) => {
    const wasRegistered = commands.has(command)
    commands.set(command, run)
    if (!wasRegistered && !handle.isDisposed) {
      handle.update(menus())
    }

    return () => {
      if (commands.get(command) === run) {
        commands.delete(command)
        if (!handle.isDisposed) {
          handle.update(menus())
        }
      }
    }
  }

  return {
    registerCommand,
    dispose: () => {
      commands.clear()
      handle.dispose()
    },
  }
}
