import { resolve } from 'node:path'
import { defineConfig } from 'vite'

const vendor = resolve(import.meta.dirname, 'vendor/openpiano')

export default defineConfig({
  base: '/',
  publicDir: resolve(import.meta.dirname, 'public'),
  resolve: {
    alias: {
      '@openpiano/score': resolve(vendor, 'score/src/index.ts'),
      '@openpiano/fingering': resolve(vendor, 'fingering/src/index.ts'),
      '@openpiano/motion': resolve(vendor, 'motion/src/index.ts'),
      '@openpiano/stage': resolve(vendor, 'stage/src/index.ts'),
      '@openpiano/audio': resolve(vendor, 'audio/src/index.ts'),
    },
  },
  build: {
    target: 'es2024',
    license: { fileName: 'third-party.md' },
  },
  optimizeDeps: {
    include: ['lucide', 'three'],
  },
  server: {
    host: '127.0.0.1',
  },
})