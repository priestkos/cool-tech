import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const file = (path) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  base: '/apps/wateryjs-lab/',
  build: {
    rolldownOptions: {
      input: {
        studies: file('./index.html'),
        cove: file('./examples/lab.html'),
      },
    },
  },
})