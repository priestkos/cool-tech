import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const vendorRoot = path.resolve(__dirname, './vendor/puppet-theater/skills/puppet-theater/assets')

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      three: path.resolve(vendorRoot, 'vendor/three.module.js'),
      '@puppet-kit': path.resolve(vendorRoot, 'lib'),
    },
  },
  assetsInclude: ['**/*.woff2'],
})