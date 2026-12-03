# Player e favicon — 2026-12-03

Critérios: controles com cores do tema, reprodução/pausa, avanço, volume, velocidade e tela cheia quando suportada; teclado e foco presos no diálogo; transcrição preservada. A proporção real continua respeitada, com raio limitado no Streaming (correção de Henrique, PR #88).

O favicon SVG usa o C de Coreletter com linhas de notícia, contrastes próprios para navegador claro/escuro via prefers-color-scheme. O tema da aba segue o sistema/navegador, não o tema interno escolhido no aplicativo.

Não há autoplay fora de uma abertura solicitada. Controles nativos continuam como fallback até os metadados carregarem. Tela cheia pode ser recusada pelo navegador; isso não impede reprodução. A transcrição é alternativa textual, não uma promessa de legenda sincronizada.
