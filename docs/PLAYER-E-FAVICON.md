# Player e favicon — 2026-12-03

Critérios: controles com cores do tema, reprodução/pausa, avanço, volume, velocidade e tela cheia quando suportada; teclado e foco presos no diálogo; transcrição preservada. A proporção real continua respeitada, com raio limitado no Streaming (correção de Henrique, PR #88).

O favicon SVG usa o C de Coreletter com linhas de notícia, contrastes próprios para navegador claro/escuro via prefers-color-scheme. O tema da aba segue o sistema/navegador, não o tema interno escolhido no aplicativo.

Não há autoplay fora de uma abertura solicitada. Controles nativos continuam como fallback até os metadados carregarem. Tela cheia pode ser recusada pelo navegador; isso não impede reprodução. A transcrição é alternativa textual, não uma promessa de legenda sincronizada.

## Verificação reproduzível

`npm --prefix frontend test` executa 18 testes Node e gera build development. Depois configure `PLAYWRIGHT_MODULE_PATH` para o módulo Playwright existente e rode `node scripts/Test-Player.mjs` na raiz (ffmpeg no PATH). O harness Angular de desenvolvimento abre apenas o player; a API é fictícia e a mídia MP4 de 4 segundos é gerada localmente. Nenhuma conta ou dado de produção é acessado. `npm --prefix frontend run build` verifica produção separadamente.

Edge headless: reprodução/pausa, busca, volume/silêncio, velocidade, transcrição, 14 pares de tema/modo, 320/390/1280px, foco/Escape e SVG com CSS claro/escuro passaram. Tela cheia depende da permissão e ainda exige teste manual no dispositivo da apresentação; Safari/Firefox não foram executados.
