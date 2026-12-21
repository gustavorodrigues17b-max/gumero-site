# Segurança do site gumero.com.br

Página estática, sem formulário, login, banco de dados, cookies ou dependências externas. O código de um site
estático sempre pode ser lido no navegador. Por isso, **nada sigiloso entra neste repositório**, nem de passagem:
o histórico também é público.

## Avisar sobre uma falha

Use o contato em <https://gumero.com.br/.well-known/security.txt>. Não abra uma issue pública com os detalhes.

## O que está implementado

| Proteção | Onde |
| --- | --- |
| Política de conteúdo (CSP): tudo bloqueado por padrão, só recursos do próprio site | `index.html` |
| Trusted Types: o navegador recusa HTML ou código montado por texto (XSS no DOM) | `index.html` |
| `upgrade-insecure-requests`, `referrer: no-referrer` e `noindex` (pré-lançamento) | `index.html` |
| Fontes, ícones, CSS e JavaScript servidos pelo próprio site | `assets/` |
| Contato de segurança (RFC 9116) | `.well-known/security.txt` |
| Documentos internos fora do site publicado | `_config.yml` |
| Verificação automática em cada alteração e toda segunda-feira | `.github/workflows/seguranca.yml` |
| Atualização mensal das ações do GitHub, fixadas por commit | `.github/dependabot.yml` |

A verificação (`.github/scripts/verificar-site.mjs`) falha se a CSP for enfraquecida, se entrar código embutido,
recurso externo, segredo ou tipo de arquivo não previsto, ou se o `security.txt` estiver perto de vencer.
O CodeQL analisa o JavaScript e os workflows.

## O que o GitHub Pages não permite

O GitHub Pages não deixa configurar cabeçalhos HTTP. A CSP em `<meta>` funciona, mas `frame-ancestors`
(proteção contra clickjacking) só vale como cabeçalho, e HSTS, `X-Frame-Options`, `X-Content-Type-Options` e
`Permissions-Policy` não têm versão em `<meta>`. Eles dependem de um serviço à frente do site, como o Cloudflare.

Os cabeçalhos estão prontos em `cloudflare/_headers` e passam a valer quando o site for servido pelo Cloudflare
Pages (comando `node .github/scripts/montar-site.mjs`, pasta de saída `dist`).

- **HSTS em etapas:** 300 segundos, depois 1 dia, 30 dias e 1 ano, com pelo menos uma semana estável entre as
  três últimas. Sem `includeSubDomains` e sem `preload` até todos os subdomínios serem validados.
- **CORS:** remover `Access-Control-Allow-Origin`, se o servidor de origem o enviar. O site não precisa dele.

## Manutenção

- Rodar antes de publicar: `node .github/scripts/verificar-site.mjs`
- Mudou a CSP em `index.html`? Atualize também o script de verificação e `cloudflare/_headers`.
- Renovar `Expires` em `.well-known/security.txt` uma vez por ano (a verificação avisa).
- No lançamento, ao retirar o `noindex`, retire também a regra correspondente no script.

## Reversão

Ponto de restauração anterior a este reforço: commit `df60b3fced17ef96de86acf5eb537a4c347db131`.

Para desfazer tudo, reverta o pull request do reforço no GitHub (botão **Revert**) e faça o merge. O GitHub Pages
republica em poucos minutos. Para um único arquivo:

```
git checkout df60b3fced17ef96de86acf5eb537a4c347db131 -- index.html
```
