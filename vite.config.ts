import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// base './' + HashRouter => the built site works from any path on any static host.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'starhop-offline',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        const assets = Object.keys(bundle).filter((path) => /\.(?:js|css|woff2?)$/.test(path));
        const data = readdirSync('public/data')
          .filter((path) => path.endsWith('.json'))
          .map((path) => 'data/' + path);
        const files = ['index.html', 'favicon.svg', 'apple-touch-icon.png', ...assets, ...data];
        const worker = readFileSync('scripts/field-worker.js', 'utf8');
        const hash = createHash('sha256')
          .update(worker)
          .update(readFileSync('index.html'))
          .update(JSON.stringify(files));
        for (const item of data) hash.update(readFileSync('public/' + item));
        this.emitFile({
          type: 'asset',
          fileName: 'field-worker.js',
          source: worker
            .replace('__FIELD_FILES__', JSON.stringify(files))
            .replace('__FIELD_VERSION__', hash.digest('hex').slice(0, 16)),
        });
      },
    },
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  server: { host: '0.0.0.0' },
  test: { environment: 'node', include: ['tests/**/*.test.ts', 'src/**/*.test.ts'], testTimeout: 30000 },
});
