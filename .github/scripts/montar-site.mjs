// Monta em dist/ só o que vai para o ar no Cloudflare Pages.
// Uso: node .github/scripts/montar-site.mjs
import { cpSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
for (const f of ['index.html', 'assets', '.well-known']) cpSync(f, `dist/${f}`, { recursive: true });
cpSync('cloudflare/_headers', 'dist/_headers');
console.log('Site montado em dist/');
