# Integração do front-end multitema de Davidy

## Escopo e histórico

Integração preparada em branch própria a partir da `main` no commit `8ad6f0b`, incorporando `feat/frontend-coreletter` (`4719c41`) por merge, preservando o histórico e os arquivos do colega. Não houve merge na `main`, alteração da branch original nem deploy.

A PR #64 tem base `feat/frontend-coreletter` e origem `main`: essa direção sincroniza a branch do front-end, não entrega o front-end à main. A nova PR de integração usa main como destino.

## Conflitos reproduzidos

O merge real apresentou conflitos de conteúdo em `frontend/src/main.ts` e `frontend/src/styles.css`. Há também incompatibilidades funcionais que Git não detecta: a troca do ponto de entrada eliminaria o onboarding e os vídeos personalizados, e o package.json da branch reduziria Angular de 22 para 19.

## Resolução

- Mantidos o layout multitema, componentes, serviços, filtros de aparência e arquivos do colega. A entrada principal usa seu shell e feed roteados.
- Preservado o fluxo da main em `personalized-app.ts`, com o template existente e CSS encapsulado em `personalized-styles.css`, acessível por **Meu radar e comunidade** (`/personalizado`). Isso mantém interesses, onboarding, vídeos, comunidade e moderação acessíveis, sem tentar reescrever tudo durante o ensaio do TCC.
- Mantidos Angular 22, TypeScript 6, builder e formato de saída usados pela main. Adicionados Router e Tailwind necessários ao novo layout. Lockfile deve refletir essa combinação, sem `--force` nem `--legacy-peer-deps`.
- Docker continua copiando `dist/radarplural/browser`, conforme o builder de aplicação Angular 22.
- Adicionado fallback da SPA para recarregar rotas do navegador; endpoints de API desconhecidos permanecem 404.
- Fontes remotas continuam opcionais na interface; build não depende de baixar as fontes do Google.

## Validação e limites

A CI contém verificação HTTP da página inicial, da rota `/personalizado` e do 404 para API inexistente, além dos testes existentes. Conferir o resultado da PR antes de integrar.

O fluxo personalizado conserva sua interface anterior dentro de uma rota própria; não foi convertido integralmente para os novos componentes. Existem componentes e serviços alternativos no aporte original que ainda não estão ligados ao ponto de entrada, preservados para revisão conjunta. Não afirmar que todas as telas presentes nos arquivos já estão navegáveis.

No ensaio humano, verificar: entrada, cadastro e saída; filtros e comparação; aparência em celular; rota personalizada com seleção de interesses e reprodução de vídeo; publicação/salvamento; moderação com administrador. A aprovação dessa verificação é diferente de simplesmente compilar.

## Resultado da preparação

Build Angular de produção aprovado (419,47 kB iniciais). Testes .NET locais: 246 aprovados, 15 ignorados por dependerem de PostgreSQL. No navegador local, confirmados feed multitema, abertura do painel de aparência e navegação para /personalizado com Histórias, comunidade e salvos. A API não estava em execução nesse teste visual: os erros de rede foram exibidos; login, onboarding autenticado e reprodução real não foram validados nesta sessão. Conferir também a CI com PostgreSQL e container na PR.

