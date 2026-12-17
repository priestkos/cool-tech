import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const root = path.resolve(import.meta.dirname)
const evangelion = path.join(root, 'vendor/evangelion/components/evangelion')

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      '@components/evangelion': evangelion,
    },
  },
  server: {
    fs: {
      allow: [root, path.join(root, 'vendor')],
    },
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 6000,
  },
})