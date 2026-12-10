import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, 'site');

export default defineConfig({
  root,
  publicDir: resolve(root, 'public'),
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: { input: { main: resolve(root, 'index.html'), notfound: resolve(root, '404.html') } },
  },
  server: { proxy: { '/api': 'http://localhost:8787' } },
});
