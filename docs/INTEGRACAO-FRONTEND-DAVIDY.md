# Integração do front-end multitema de Davidy

## Escopo e histórico

Integração preparada em branch própria a partir da `main` no commit `8ad6f0b`, incorporando `feat/frontend-coreletter` (`4719c41`) por merge, preservando o histórico e os arquivos do colega. Não houve merge na `main`, alteração da branch original nem deploy.

A PR #64 tem base `feat/frontend-coreletter` e origem `main`: essa direção sincroniza a branch do front-end, não entrega o front-end à main. A nova PR de integração usa main como destino.

## Conflitos reproduzidos

O merge real apresentou conflitos de conteúdo em `frontend/src/main.ts` e `frontend/src/styles.css`. Há também incompatibilidades funcionais que Git não detecta: a troca do ponto de entrada eliminaria o onboarding e os vídeos personalizados, e o package.json da branch reduziria Angular de 22 para 19.

## Resolução

- Mantidos o layout multitema, componentes, serviços, filtros de aparência e arquivos do colega. A entrada principal usa seu shell e feed roteados.
- Preservado o fluxo da main em `personalized-app.ts`, com o template existente e CSS encapsulado em `personalized-styles.css`, acessível por **Meu radar e comunidade** (`/personalizado`). Isso mantém interesses, onboarding, vídeos, comunidade e moderação acessíveis, sem tentar reescrever tudo durante o ensaio do TCC.
- A rota preservada usa os tokens de tema, tipografia, contraste e modo escuro do shell do Davidy. O player mostra controles e oferece a transcrição legível da narração.
- Integrada a geração em português com voz Kokoro licenciada, trechos RSS curtos atribuídos, ilustração vetorial original e retenção existente de MP4 por 72 horas. Não baixa nem imita fotografias de notícias; detalhes e licenças estão em `docs/decisoes/0005-narracao-e-ilustracoes.md`.
- Mantidos Angular 22, TypeScript 6, builder e formato de saída usados pela main. Adicionados Router e Tailwind necessários ao novo layout. Lockfile deve refletir essa combinação, sem `--force` nem `--legacy-peer-deps`.
- Docker continua copiando `dist/radarplural/browser`, conforme o builder de aplicação Angular 22.
- Adicionado fallback da SPA para recarregar rotas do navegador; endpoints de API desconhecidos permanecem 404.
- Fontes remotas continuam opcionais na interface; build não depende de baixar as fontes do Google.

## Validação e limites

A CI contém verificação HTTP da página inicial, da rota `/personalizado` e do 404 para API inexistente, além dos testes existentes. A branch atualizada está na PR #65; confira o novo CI e a aprovação dessa versão antes de integrar.

O fluxo personalizado conserva sua interface anterior dentro de uma rota própria; não foi convertido integralmente para os novos componentes. Existem componentes e serviços alternativos no aporte original que ainda não estão ligados ao ponto de entrada, preservados para revisão conjunta. Não afirmar que todas as telas presentes nos arquivos já estão navegáveis.

No ensaio humano, verificar: entrada, cadastro e saída; filtros e comparação; aparência em celular; rota personalizada com seleção de interesses e reprodução de vídeo; publicação/salvamento; moderação com administrador. A aprovação dessa verificação é diferente de simplesmente compilar.

## Resultado da preparação

Build Angular de produção aprovado (423,19 kB iniciais). Testes locais: 18 do gerador de vídeo e 248 .NET aprovados; 15 integrações PostgreSQL foram ignoradas por falta de banco descartável. Uma renderização HyperFrames com faixa de áudio local gerou um MP4 de 9,3 s e 1,4 MB. No navegador local, o feed multitema, o painel de aparência e a navegação para `/personalizado` foram verificados anteriormente. Login real, onboarding autenticado, reprodução do asset de produção e uso de PostgreSQL ainda dependem dos checks de CI e de ensaio humano. A branch tem commits novos; a aprovação anterior não cobre automaticamente esta versão.
