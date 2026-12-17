import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import development from './$lm-config/env/.development.js';
import production from './$lm-config/env/.production.js';
import pkg from './package.json' with { type: 'json' };

const projectDir = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig(({ command }) => {
  const env = command === 'build' ? production : development;
  const proxy = Object.fromEntries(
    ['/vue2-mobile/api', '/vue2-pc/api', '/vue3/api', '/react-app/api'].map((prefix) => [
      prefix,
      { target: env.APP_BASE_API, changeOrigin: true, secure: false, rewrite: (path) => path.slice(prefix.length) || '/' },
    ]),
  );

  return {
    plugins: [react()],
    base: env.Build_Path,
    define: {
      GLOBAL_INFO: JSON.stringify({ ...env, APP_NAME: pkg.name, APP_VERSION: pkg.version, APP_PATH: projectDir }),
    },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    css: { preprocessorOptions: { less: { javascriptEnabled: true } } },
    server: { port: env.PORT, headers: { 'Access-Control-Allow-Origin': '*' }, proxy },
    build: {
      outDir: fileURLToPath(new URL('../dist/qiankun', import.meta.url)),
      // 子应用构建产物也存放在同一目录中。
      emptyOutDir: false,
    },
  };
});
