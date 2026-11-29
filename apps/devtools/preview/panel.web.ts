import { applyThemeClasses } from '@octane-xplat/ui'
import { createRoot } from 'octane'
import { Panel } from './Panel.web.tsrx'

applyThemeClasses(document.documentElement)
createRoot(document.getElementById('root')!).render(Panel, {})
