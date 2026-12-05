import { fileURLToPath } from 'node:url'
import { macos } from '@octane-xplat/cli/macos/vite'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) =>
  macos(mode, {
    root: fileURLToPath(new URL('.', import.meta.url)),
    entry: 'main.tsrx',
    outDir: 'dist',
  }),
)
