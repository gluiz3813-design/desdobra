import fs from 'node:fs';
import { defineConfig } from 'vite';

// páginas geradas por scripts/paginas-modelos.mjs
const MODELOS = fs.existsSync('modelos')
  ? Object.fromEntries(fs.readdirSync('modelos').filter((f) => f.endsWith('.html')).map((f) => ['modelo-' + f.slice(0, -5), 'modelos/' + f]))
  : {};

// Política de segurança de conteúdo aplicada na versão publicada:
// só carrega scripts, estilos, fontes e imagens do próprio site, e não envia dados para fora.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "worker-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function cleanUrl(req, _res, next) {
  const [path, query] = req.url.split('?');
  if (path === '/gerador' || path === '/3d' || path === '/privacidade' || /^\/modelos\/[a-z0-9-]+$/.test(path)) req.url = path + '.html' + (query ? '?' + query : '');
  next();
}

export default defineConfig(({ command }) => ({
  server: { host: 'localhost' },
  preview: { host: 'localhost' },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: { index: 'index.html', gerador: 'gerador.html', notfound: '404.html', ver3d: '3d.html', privacidade: 'privacidade.html', ...MODELOS } },
  },
  plugins: [{
    // No ar a Vercel serve /gerador sem ".html" (cleanUrls). Isto faz o mesmo no servidor local.
    name: 'enderecos-limpos',
    configureServer(server) { server.middlewares.use(cleanUrl); },
    configurePreviewServer(server) { server.middlewares.use(cleanUrl); },
  }, {
    name: 'csp-na-publicacao',
    transformIndexHtml(html) {
      if (command !== 'build') return html;
      return html.replace('<meta charset="utf-8">',
        `<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="${CSP}">`);
    },
  }],
}));
