import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const directorTarget = process.env.OPEN_SCENES_DIRECTOR_URL ?? 'http://127.0.0.1:8731'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/viewer': {
        target: directorTarget,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/viewer/, ''),
      },
      '/scenes': { target: directorTarget, changeOrigin: true },
      '/api': { target: directorTarget, changeOrigin: true },
    },
  },
})