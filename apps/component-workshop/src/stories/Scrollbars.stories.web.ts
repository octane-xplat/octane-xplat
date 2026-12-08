import { defineStory } from '@octane-xplat/workshop'
import { ScrollbarsDemo } from '../scrollbars-demo.web.tsrx'

export const Custom = defineStory({
  id: 'scrollbars/custom',
  title: 'Scrollbars / Activity history',
  componentId: '@octane-xplat/scrollbars#ScrollArea',
  gallery: { group: 'primitives' },
  targets: ['web'],
  component: ScrollbarsDemo,
  args: {},
})
