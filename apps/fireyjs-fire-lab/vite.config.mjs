import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    rolldownOptions: { input: ['index.html'] },
  },
  optimizeDeps: { include: ['three', 'three/webgpu', 'three/tsl'] },
})