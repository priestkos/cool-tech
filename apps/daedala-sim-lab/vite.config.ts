import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { daedala } from 'daedala/vite'

const root = path.resolve(__dirname)

const packPages = ['hello', 'growth', 'destruction', 'erosion'] as const

export default defineConfig({
  plugins: [react(), tailwindcss(), daedala({ project: root })],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    dedupe: ['three', 'daedala'],
  },
  optimizeDeps: { exclude: ['daedala'] },
  server: {
    fs: {
      allow: [root, path.resolve(__dirname, 'vendor/daedala'), path.resolve(__dirname, 'packs')],
    },
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 8000,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        ...Object.fromEntries(
          packPages.map((p) => [`pack-${p}`, path.resolve(__dirname, `packs/${p}/web/index.html`)]),
        ),
      },
    },
  },
})