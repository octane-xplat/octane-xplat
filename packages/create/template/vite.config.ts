import { buildTarget, defineConfig } from 'octane-xplat/vite'

export default defineConfig(() => (buildTarget() === 'web' ? { server: { port: 5200 } } : {}))
