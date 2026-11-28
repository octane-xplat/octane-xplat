import { BalancedTitle } from '../../../../examples/text/balanced-title.tsrx'
import { defineStory } from '@octane-xplat/workshop'

export const Basic = defineStory({
  id: 'balanced-text/basic',
  title: 'BalancedText / Title and caption',
  componentId: '@octane-xplat/ui#BalancedText',
  gallery: { group: 'primitives' },
  targets: ['web'],
  component: BalancedTitle,
  args: {},
})
