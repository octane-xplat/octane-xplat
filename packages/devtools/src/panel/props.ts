import type { Renderable } from '@octane-xplat/ui'

export type DevtoolsCommand = 'find' | 'save'
export type RegisterDevtoolsCommand = (command: DevtoolsCommand, run: () => void) => () => void

export interface ActionKeyboardProps {
  onEscape: () => void
  children?: Renderable
}
