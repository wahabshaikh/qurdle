import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, 'site');

// Inserts the Google Tag Manager container ID from VITE_GTM_ID, or drops the tags when it isn't set.
function tagManager(id) {
  return {
    name: 'qurdle-gtm',
    transformIndexHtml(html) {
      if (!/^GTM-[A-Z0-9]+$/.test(id || '')) return html.replace(/<!-- gtm:start[\s\S]*?<!-- gtm:end -->\n?/g, '');
      return html.replaceAll('__GTM_ID__', id).replace(/<!-- gtm:(start|end)[^>]*-->\n?/g, '');
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_');
  return {
    root,
    publicDir: resolve(root, 'public'),
    envDir: import.meta.dirname,
    plugins: [tagManager(env.VITE_GTM_ID)],
    build: {
      outDir: resolve(import.meta.dirname, 'dist'),
      emptyOutDir: true,
      rollupOptions: { input: { main: resolve(root, 'index.html'), notfound: resolve(root, '404.html') } },
    },
    server: { proxy: { '/api': 'http://localhost:8787' } },
  };
});
