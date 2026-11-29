import { applyThemeClasses } from '@octane-xplat/ui'
import { createRoot } from 'octane'
import { Preview } from './Preview.web.tsrx'

applyThemeClasses(document.documentElement)
createRoot(document.getElementById('root')!).render(Preview, {})
