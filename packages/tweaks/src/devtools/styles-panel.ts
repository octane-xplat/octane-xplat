import { defineDevtoolsPanel } from '@octane-xplat/devtools/panel'
import { StylesPanel } from './Panel.tsrx'

export default defineDevtoolsPanel({
  id: 'styles',
  icon: 'devtools-palette',
  title: 'Styles',
  Panel: StylesPanel,
})
