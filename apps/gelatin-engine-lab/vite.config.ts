import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  optimizeDeps: {
    exclude: ['@gelatin/engine'],
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 8000,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        field: path.resolve(__dirname, 'field/index.html'),
      },
    },
  },
})