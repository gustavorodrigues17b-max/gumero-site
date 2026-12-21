// Barra alterações que enfraqueçam a segurança do site. Sem dependências.
// Uso: node .github/scripts/verificar-site.mjs [pasta]
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';

const raiz = process.argv[2] ?? '.';
const erros = [];
const exige = (ok, msg) => { if (!ok) erros.push(msg); };

const arquivos = readdirSync(raiz, { recursive: true, withFileTypes: true })
  .filter(f => f.isFile())
  .map(f => relative(raiz, join(f.parentPath, f.name)).split(sep).join('/'))
  .filter(f => !/^(\.git|dist)\//.test(f));
const ler = f => readFileSync(join(raiz, f), 'utf8');

// 1. Só entram no repositório (público) os tipos de arquivo que o site usa.
const permitidos = [
  /^(index\.html|CNAME|SECURITY\.md|README\.md|_config\.yml|\.gitignore)$/,
  /^cloudflare\/_headers$/,
  /^\.well-known\/security\.txt$/,
  /^\.github\/(dependabot\.yml|workflows\/[\w-]+\.yml|scripts\/[\w-]+\.mjs)$/,
  /^assets\/[\w\/-]+\.(css|js|svg|png|woff2)$/,
  /^assets\/fonts\/LICENSE-[\w-]+\.txt$/,
];
for (const f of arquivos) exige(permitidos.some(r => r.test(f)), `arquivo não previsto: ${f}`);

// 2. Segredos em qualquer arquivo de texto.
const segredos = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bgithub_pat_\w{30,}/,
  /\bAKIA[0-9A-Z]{16}\b/, /\bAIza[\w-]{35}/, /\bsk-[\w-]{20,}/, /\bxox[abprs]-[\w-]{10,}/,
  /\b(senha|password|passwd|secret|api_?key|token)\b\s*[:=]\s*["'][^"']{6,}["']/i,
];
for (const f of arquivos.filter(f => !['.png', '.woff2'].includes(extname(f)))) {
  const texto = ler(f);
  for (const r of segredos) exige(!r.test(texto), `possível segredo em ${f} (${r.source.slice(0, 30)})`);
}

// 3. CSP e demais proteções da página.
const html = ler('index.html');
const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? '';
const diretivas = Object.fromEntries(csp.split(';').map(d => d.trim().split(/\s+/)).filter(d => d[0]).map(([n, ...v]) => [n, v.join(' ')]));
const esperado = {
  'default-src': "'none'", 'script-src': "'self'", 'style-src': "'self'", 'font-src': "'self'", 'img-src': "'self'",
  'connect-src': "'none'", 'object-src': "'none'", 'base-uri': "'none'", 'form-action': "'none'", 'frame-src': "'none'",
  'worker-src': "'none'", 'manifest-src': "'none'", 'media-src': "'none'", 'upgrade-insecure-requests': '',
  'require-trusted-types-for': "'script'", 'trusted-types': "'none'",
};
for (const [n, v] of Object.entries(esperado)) exige(diretivas[n] === v, `CSP: ${n} deveria ser "${v}" e está "${diretivas[n]}"`);
for (const n of Object.keys(diretivas)) exige(n in esperado, `CSP: diretiva não prevista ${n}`);
exige(html.indexOf('Content-Security-Policy') < html.search(/<(link|script|style)\b/), 'a CSP precisa vir antes de qualquer recurso');
exige(/<meta name="robots" content="noindex">/.test(html), 'noindex removido (o site está em pré-lançamento)');
exige(/<meta name="referrer" content="no-referrer">/.test(html), 'política de referrer removida');

// Cabeçalhos do Cloudflare: a mesma CSP da página, mais o bloqueio de clickjacking.
const cab = Object.fromEntries(ler('cloudflare/_headers').split('\n').map(l => l.match(/^  ([\w-]+): (.+)$/)).filter(Boolean).map(m => [m[1], m[2]]));
const lista = s => (s ?? '').split(';').map(d => d.trim()).filter(Boolean).sort().join(';');
exige(lista(cab['Content-Security-Policy']) === lista(`${csp};frame-ancestors 'none'`), 'CSP do cabeçalho diferente da CSP da página');
exige(cab['X-Frame-Options'] === 'DENY', 'X-Frame-Options deveria ser DENY');
exige(cab['X-Content-Type-Options'] === 'nosniff', 'X-Content-Type-Options deveria ser nosniff');
exige(cab['Referrer-Policy'] === 'no-referrer', 'Referrer-Policy deveria ser no-referrer');
exige(/^max-age=\d+$/.test(cab['Strict-Transport-Security'] ?? ''), 'HSTS só com max-age, sem includeSubDomains nem preload');
exige('Permissions-Policy' in cab, 'Permissions-Policy ausente');

// 4. Nada embutido nem carregado de fora.
exige(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), 'script embutido no HTML');
exige(!/<style\b|\sstyle\s*=/i.test(html), 'estilo embutido no HTML');
exige(!/\son[a-z]+\s*=/i.test(html), 'evento embutido no HTML');
exige(!/javascript:/i.test(html), 'link javascript:');
for (const [, url] of html.matchAll(/<(?:script|link|img|iframe|source)\b[^>]*?\b(?:src|href)="([^"]+)"/gi))
  exige(!/^(https?:)?\/\//i.test(url), `recurso externo: ${url}`);
for (const [tag] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi))
  exige(/rel="[^"]*noopener/.test(tag), `link sem noopener: ${tag}`);
for (const f of arquivos.filter(f => f.endsWith('.css')))
  exige(!/url\(\s*["']?(https?:)?\/\/|@import/i.test(ler(f)), `recurso externo em ${f}`);
for (const f of arquivos.filter(f => f.startsWith('assets/') && f.endsWith('.js')))
  exige(!/\b(innerHTML|outerHTML|insertAdjacentHTML|eval|srcdoc)\b|document\.write|new Function|sourceMappingURL/.test(ler(f)), `função perigosa em ${f}`);
for (const f of arquivos.filter(f => f.endsWith('.svg')))
  exige(!/<script|\son[a-z]+=|<foreignObject/i.test(ler(f)), `SVG com código em ${f}`);

// 5. security.txt válido e com mais de 30 dias de validade.
const validade = Date.parse(ler('.well-known/security.txt').match(/^Expires: (.+)$/m)?.[1]);
exige(validade - Date.now() > 30 * 864e5, 'security.txt vencido ou perto de vencer: renove o campo Expires');

if (erros.length) { console.error(erros.map(e => `ERRO ${e}`).join('\n')); process.exit(1); }
console.log(`OK: ${arquivos.length} arquivos verificados`);
