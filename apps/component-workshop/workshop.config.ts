import type { WorkshopConfig } from '@octane-xplat/workshop'

export default {
  defaultView: 'gallery',
  providerModules: ['./src/providers.web.tsrx'],
  stories: { include: ['src/stories/*.stories.ts', 'src/stories/*.stories.web.ts'] },
} satisfies WorkshopConfig
