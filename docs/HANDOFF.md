# Estado da base automatizada


## Player e favicon — 2026-12-03

Branch `fix/player-favicon-20261203`: favicon SVG adaptativo via CSS interno, asset configurado no Angular e link HTML; controles próprios de reprodução, posição, volume, velocidade e tela cheia no modal. Mantida a correção de Henrique (#88), transcrição e devolução de foco. O script `scripts/Test-Player.mjs` precisa de build development (usa o debug Angular apenas como harness), Playwright e ffmpeg local; mídia fictícia é gerada nos artefatos ignorados.

Validação: 18 testes Node, builds development/produção e Edge headless com mídia sintética aprovados. O navegador verificou reprodução/pausa/posição/volume/velocidade/transcrição, 14 pares de tema/modo, larguras 320/390/1280, foco/Escape e CSS do favicon claro/escuro em 16/32px; imagens 390px e favicon 32px inspecionadas. Não há merge/deploy desta branch; Safari/Firefox e tela cheia real do dispositivo não foram validados.



## Apresentação final — 2026-12-03

Branch `docs/tcc-final-presentation-20261203`: apresentação editável de dez slides em português, com notas, tempos de ensaio e paleta base clara/escura do site. [Deck no Spaces](https://chatgpt.com/space/page_aa3796c63ee0819189d914b73a438af5). Fonte e roteiro de uso em `docs/presentation-2026-12-03/`. Referência de código `cb9e3ef`: comunidade/público, feed pessoal, arquitetura, Worker, denúncia/ocultação, comparação simulada e limites. Aprovação prévia de publicações permanece futura nesta fotografia. Dez slides renderizados e inspecionados individualmente, sem recorte ou sobreposição observados. Notas finais salvas no deck. Sem mudança de aplicação, merge, deploy, compartilhamento público ou gravação de demo. Reconciliar o material após novas entregas de moderação e ensaiar na instância/projetor antes da banca.

## Auditoria de contas — 2026-12-03

Issue #82, branch `fix/account-security-audit-20261203`: custo explícito Identity V3/PBKDF2 de 210.000 iterações, atualização de hash legado em login válido e ticket com prazo absoluto de oito horas. Critérios e auditoria em [SEGURANCA-2026-12-03.md](SEGURANCA-2026-12-03.md). Sem alteração de configuração/contas/banco real. Cifragem em repouso, TLS efetivo, grants e restauração de backup continuam pendentes de verificação operacional. Moderação/revogação de papel é incremento separado #79. Resultado final dos testes consta na PR.
