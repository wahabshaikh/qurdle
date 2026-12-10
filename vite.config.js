import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, 'site');

// Inserts the GA4 measurement ID from VITE_GA_ID, or drops the tag when it isn't set.
function analytics(id) {
  return {
    name: 'qurdle-analytics',
    transformIndexHtml(html) {
      const block = /<!-- ga:start[\s\S]*?<!-- ga:end -->/;
      if (!/^G-[A-Z0-9]+$/.test(id || '')) return html.replace(block, '');
      return html.replaceAll('__GA_ID__', id).replace(/<!-- ga:(start|end)[^>]*-->\n?/g, '');
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_');
  return {
    root,
    publicDir: resolve(root, 'public'),
    envDir: import.meta.dirname,
    plugins: [analytics(env.VITE_GA_ID)],
    build: {
      outDir: resolve(import.meta.dirname, 'dist'),
      emptyOutDir: true,
      rollupOptions: { input: { main: resolve(root, 'index.html'), notfound: resolve(root, '404.html') } },
    },
    server: { proxy: { '/api': 'http://localhost:8787' } },
  };
});
