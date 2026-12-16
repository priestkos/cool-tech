import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const rootDir = path.dirname(new URL(import.meta.url).pathname)
const vendorThree = path.resolve(rootDir, 'public/vendor/explainer-video/vendor/three.module.js')

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './src'),
      three: vendorThree,
    },
  },
})