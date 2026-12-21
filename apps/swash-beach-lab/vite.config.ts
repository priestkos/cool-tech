import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: Number(process.env.PORT ?? 5180),
    strictPort: false,
    hmr: process.env.NO_HMR ? false : undefined,
  },
  build: {
    target: 'es2023',
    chunkSizeWarningLimit: 4000,
    rollupOptions: { input: { main: resolve('index.html') } },
  },
});