import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Keeps app.html as the clean Vite source entry while outputting the
 * self-contained single-file build to both dist/index.html and ./index.html.
 */
function standaloneIndexHtmlPlugin() {
  return {
    name: 'standalone-index-html',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === '/' || req.url === '/index.html') {
          req.url = '/app.html';
        }
        next();
      });
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const builtAppHtml = path.join(distDir, 'app.html');
      const distIndexHtml = path.join(distDir, 'index.html');
      const rootIndexHtml = path.resolve(__dirname, 'index.html');

      if (fs.existsSync(builtAppHtml)) {
        const html = fs.readFileSync(builtAppHtml, 'utf8');
        fs.writeFileSync(distIndexHtml, html, 'utf8');
        fs.unlinkSync(builtAppHtml);
        fs.writeFileSync(rootIndexHtml, html, 'utf8');
      } else if (fs.existsSync(distIndexHtml)) {
        fs.copyFileSync(distIndexHtml, rootIndexHtml);
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    viteSingleFile({ removeViteModuleLoader: true }),
    standaloneIndexHtmlPlugin(),
  ],
  build: {
    target: 'es2020',
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    rollupOptions: {
      input: path.resolve(__dirname, 'app.html'),
    },
  },
});
