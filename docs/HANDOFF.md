# Estado da base automatizada

## CLI de rotação controlada — 2026-12-03

Branch `feat/controlled-session-key-rotation-20261203`: `--rotate-session-keys --acknowledge-session-logout` com certificado ativo cria/confere uma chave cifrada antes de revogar as anteriores por IKeyManager, preservando registros. Sem confirmação/certificado, não altera o repositório. Encerra antes de migrações, bootstrap e HTTP; modo padrão sem mudança. Não é transação atômica nem bloqueio distribuído: operador deve parar escritores, planejar logout, reiniciar todas as réplicas e validar cookies antes/depois. Manual em [ROTACAO-CHAVES-SESSAO.md](ROTACAO-CHAVES-SESSAO.md). Nenhum certificado, banco ou sessão real foi alterado nesta entrega.

## Recuperação de MP4 acima do limite — 2026-12-03

Branch `fix/video-size-budget-20261203`: diagnóstico da execução `47160775103`, coleta aprovada e lote com três MP4 prontos/um acima de 3 MiB. Novo fallback recodifica apenas MP4 grande uma vez no FFmpeg do host, preservando áudio, limite final, lote e cooldown. Sem render/TTS adicional. 23 testes Node com mídia sintética real passaram, cinco testes de orçamento repetidos após sanitização de timeout; Worker Release sem avisos/erros. Sem execução de produção. Critérios, diagnóstico e limites em `QA-VIDEO-BUDGET-2026-12-03.md`.

## Proteção opcional do key ring — 2026-12-03

Branch `feat/data-protection-certificate-20261203`: configuração opt-in de certificado PFX RSA para proteger novas chaves Data Protection no PostgreSQL, com certificado anterior opcional para rotação. Sem opções, comportamento legado permanece com aviso; opções inválidas falham fechadas com mensagem genérica. Sete testes aprovados usam exclusivamente certificados e XML efêmeros em memória, incluindo cifragem real, reinício e rotação. Manual e variáveis Render em [CHAVES-DATA-PROTECTION.md](CHAVES-DATA-PROTECTION.md). Nenhum certificado real foi criado/configurado; XML legado em claro não é recriptografado e nenhuma sessão/chave foi revogada. Ativação, tratamento do legado, TLS, grants e restauração seguem pendentes operacionais da #82.

## Apresentação offline e sincronização de fatos — 2026-12-03

Branch `docs/presentation-release-sync-20261203`: complemento autônomo `docs/presentation-2026-12-03/coreletter-presentation.html`, dez slides PT e notas, sem CDN/rede/instalação. Navegação por teclado/botões, impressão com notas e preferência de movimento reduzido. Fonte `deck.json` atualizada para `42b049d`, incluindo aprovação administrativa, Plus R$ 9,90 e rascunhos ABNT com revisão obrigatória. Edge headless aprovou navegação, notas, foco, impressão, 1280/390px, ausência de overflow e zero pedidos externos/erros. Capturas de abertura/fechamento inspecionadas. Spaces sincronizado e salvo (versão 7), dez slides renderizados novamente e slides alterados 7/8/10 inspecionados. Não presume deploy, aprovação em projetor ou gravação de demo.

## Preço Plus e cards concisos — 2026-12-03

Branch `fix/plus-pricing-20261203`, issue #81: catálogo compartilhado passa de R$ 19,90 para R$ 9,90 mantendo quota 60; card Plus na rota ativa mostra “Tudo o que está incluso no Free +” e quota ampliada, temas e referências ABNT (integradas na #95). Cards usam flex para alinhar status/ações. Sem cobrança real ou novo fluxo de assinatura. Modelo hipotético atualizado em `RENTABILIDADE.md` (margem 46,5%, equilíbrio 174). TDD: RED de preço 9,90 versus 19,90; GREEN 29 testes financeiros/catálogo. Build Angular de produção e script de navegador `Test-PlanCards.mjs` aprovados: visitante/Free/Plus em 1280/390/320px, preço, benefícios, avisos sem cobrança, alinhamento e ausência de overflow do documento. Capturas 1280/390px inspecionadas; API fictícia, sem validação de produção. Critérios e limites em `QA-PLUS-PRICING-2026-12-03.md`.


## Referências ABNT Plus — 2026-12-03

Issue #80, branch `feat/plus-abnt-references-20261203`: endpoint protegido pelo plano Plus atual no banco, referências por fonte com data de acesso confirmada pelo leitor, cópia com feedback/fallback manual e CTA para Free. Metadados RSS incompletos são rascunhos explícitos; não fabrica autor/data e não faz scraping. Contrato em `backend/API.md`, fontes/limites/testes em [REFERENCIAS-ABNT.md](REFERENCIAS-ABNT.md). 304 testes .NET com PG17 descartável, 21 Node e builds Angular dev/prod passaram na base `cb9e3ef`. Sem migração, cobrança ou mudança real de plano. Complemento operacional da #82 em [OPERACAO-NEON-SEGURANCA.md](OPERACAO-NEON-SEGURANCA.md), procedimento documentado sem execução real.


## Player e favicon — 2026-12-03

Branch `fix/player-favicon-20261203`: favicon SVG adaptativo via CSS interno, asset configurado no Angular e link HTML; controles próprios de reprodução, posição, volume, velocidade e tela cheia no modal. Mantida a correção de Henrique (#88), transcrição e devolução de foco. O script `scripts/Test-Player.mjs` precisa de build development (usa o debug Angular apenas como harness), Playwright e ffmpeg local; mídia fictícia é gerada nos artefatos ignorados.

Validação: 18 testes Node, builds development/produção e Edge headless com mídia sintética aprovados. O navegador verificou reprodução/pausa/posição/volume/velocidade/transcrição, 14 pares de tema/modo, larguras 320/390/1280, foco/Escape e CSS do favicon claro/escuro em 16/32px; imagens 390px e favicon 32px inspecionadas. Não há merge/deploy desta branch; Safari/Firefox e tela cheia real do dispositivo não foram validados.



## Apresentação final — 2026-12-03

Branch `docs/tcc-final-presentation-20261203`: apresentação editável de dez slides em português, com notas, tempos de ensaio e paleta base clara/escura do site. [Deck no Spaces](https://chatgpt.com/space/page_aa3796c63ee0819189d914b73a438af5). Fonte e roteiro de uso em `docs/presentation-2026-12-03/`. Referência de código `cb9e3ef`: comunidade/público, feed pessoal, arquitetura, Worker, denúncia/ocultação, comparação simulada e limites. Aprovação prévia de publicações permanece futura nesta fotografia. Dez slides renderizados e inspecionados individualmente, sem recorte ou sobreposição observados. Notas finais salvas no deck. Sem mudança de aplicação, merge, deploy, compartilhamento público ou gravação de demo. Reconciliar o material após novas entregas de moderação e ensaiar na instância/projetor antes da banca.

## Auditoria de contas — 2026-12-03

Issue #82, branch `fix/account-security-audit-20261203`: custo explícito Identity V3/PBKDF2 de 210.000 iterações, atualização de hash legado em login válido e ticket com prazo absoluto de oito horas. Critérios e auditoria em [SEGURANCA-2026-12-03.md](SEGURANCA-2026-12-03.md). Sem alteração de configuração/contas/banco real. Cifragem em repouso, TLS efetivo, grants e restauração de backup continuam pendentes de verificação operacional. Moderação/revogação de papel é incremento separado #79. Resultado final dos testes consta na PR.

## Temas com gradiente — 2026-12-01

Sugestão do professor na apresentação de 01/12 ("diferencial visual: paleta de cores com gradiente", registrada no grupo por Davidy e Lindomar). O post de referência no X não pôde ser aberto pela rede da sessão de IA; as paletas são originais e podem ser ajustadas quando a equipe trouxer as cores do post.

- Três temas Plus novos: Aurora (violeta → rosa → laranja), Oceano (azul → verde-água) e Pôr do sol (vermelho → laranja → magenta), cada um com claro e escuro, em `frontend/src/styles.css` (`--g1..--g3`).
- Gradiente em botões de destaque, logotipo e títulos principais (`.grad-text`), destaque do Meu radar, brilho suave no fundo e linha do cabeçalho. Nos temas antigos as paradas são a própria cor de destaque: visual inalterado.
- `tests/theme-contrast.test.mjs` passou a exigir AA (4,5:1) de cada parada contra o texto do botão, o papel e a superfície: 14 blocos de tema e 18 paradas verificados. Em `forced-colors` o gradiente é desligado.
- Não mexe no card de vídeo nem no popup do player (issue #70, com Davidy). Ilustração dos cards no modo escuro ainda tem faixas laterais claras; fica para a #70.

## Painel administrativo — 2026-12-01 (branch `ccr-126350d8-31mtc1`)

Pedido do Hugo (tech lead), que confirmou a mudança de API. O banco de produção foi migrado para o **Neon** (informado pelo Hugo; a URL fica só no Render e no secret `INGESTAO_DATABASE_URL`, nunca no repositório). O `coreletter-db` suspenso do Render não é mais o banco usado.

- `BootstrapAdminEmail` aceita vários e-mails (vírgula, ponto e vírgula ou espaço); promove admin + Plus a cada inicialização e loga só quantidades. Código em `backend/RadarPlural.Api/Admin.cs`.
- Área `/api/admin/*` com papel admin **e** `IsAdmin` conferido no banco a cada pedido: `GET members` (busca, filtros, uso do mês), `PUT members/{id}/plan` (movido para o grupo, mesmo contrato), `PUT members/{id}/admin` (sem auto-rebaixamento), `GET stats` (indicadores agregados).
- Migração `MembroCriadoEm` (`Members.CreatedAt`, nula para contas antigas; sem valor padrão no banco para não inventar data).
- Tela `/admin` (Angular): visão geral com indicadores e gráficos, aba Membros com troca de plano, promoção/remoção de admin e exportação CSV. Cores dos gráficos isoladas em `--chart-*` (paleta de referência validada para daltonismo) até a paleta oficial chegar.
- TDD: RED com 9 falhas esperadas (263 aprovados); GREEN com **272 testes .NET aprovados, 0 ignorados**, PostgreSQL 16 descartável. Mutação: sem a conferência do banco, o teste de rebaixamento falha. Frontend: 4 testes Node e build de produção aprovados. Percurso real no navegador (API + base `coreletter_demo` + contas fictícias `@example.invalid`): promoção por lista (2 de 3, com aviso do e-mail sem conta), troca de plano, promoção de admin, própria caixa bloqueada; desktop 1280, celular 390 e modo escuro sem overflow horizontal.
- Limites: SDK usado localmente foi 10.0.115 (o `global.json` pede 10.0.302; a CI usa o fixado). `pwsh` indisponível: `Test-Api.ps1` não foi executado aqui (o contrato de plano não mudou). Não houve deploy; as contas administrativas reais dependem de configurar `BootstrapAdminEmail` no Render. Guia: `docs/PAINEL-ADMIN.md`.

## Estado atual — feed pessoal com vídeo — 2026-12-01

- `origin/main` inclui a PR “Personalized feed with HyperFrames story videos” (merge `e5ce9ab`). Render publicou essa base: página e bundle frontend respondem `200`; a API está pronta.
- O workflow de produção gerou quatro vídeos HyperFrames no PostgreSQL do Render, sem falhas. Os quatro endpoints públicos foram consultados e retornaram `200 video/mp4` com os bytes esperados; execução registrada no GitHub Actions.
- API: `GET /topics`, `GET/PUT /me/interests`, `GET /me/feed` e `GET /videos/{storyId}`. Migrações `MemberInterests` e `StoryVideoAssets`.
- Worker `--gerar-videos` chama HyperFrames via Docker, armazena MP4 de até 3 MiB no PostgreSQL existente e remove ativos após 72 horas. O workflow de ingestão gera até quatro vídeos por lote.
- O backend aplica os interesses salvos ao feed. Os MP4 são composições verticais de manchetes/fontes, sem narração factual gerada por IA.
- Verificações locais da entrega anterior: build .NET Release sem avisos/erros; 261 testes .NET e 17 testes do gerador aprovados com PostgreSQL temporário; render e Worker/API ponta a ponta.
- Interface Angular publicada pela PR “feat(front): connect personalized video feed”: após cadastro/login sem interesses, a pessoa escolhe temas; as preferências são persistidas; “Meu feed” consome `/me/feed` e mostra player nativo sem autoplay quando o MP4 está pronto, com fontes e estados pendentes; “Meus interesses” permite editar ou limpar a seleção.
- CI da PR e do merge na `main` passou nos jobs backend, frontend, container e vídeo. Build Angular local de produção passou. Render respondeu `200` e o bundle publicado foi conferido pelos textos das novas telas e do player; os quatro MP4 da execução de produção continuam servidos como `video/mp4`.
- Limite: quatro vídeos foram gerados na execução de produção; nem toda história já tem vídeo. O Worker produz lotes de até quatro após a coleta e cada arquivo expira em 72 horas. O percurso autenticado no navegador do Render ainda depende de uma conta de demonstração para conferência manual.
- A avaliação inicial continua em `docs/AVALIACAO-UX-FEED-PERSONALIZADO-2026-11-30.md` como fotografia da UI antes da implementação.
- Agenda: `planning/now.md` registra ensaio do professor em 30/11 e apresentação final em 04/12; confirme a data exata antes da banca.

## Histórico: `fix/49-ajustes` (26/11/2026)

Ajustes D1 e D2 (`correcao_49.md`):
- **D1 (`chave_reutilizada`)**: `CompareStory` passou a retornar `chave_reutilizada` quando `ReserveResult.AlreadyReserved` ocorre sem resultado em cache; `POST /api/comparisons` mapeia para HTTP `409` em `ProblemDetails` com `code: "chave_reutilizada"` (mantendo `error` para compatibilidade). `scripts/Test-Comparisons.ps1`, `backend/API.md`, `docs/contratos/comparacao-v1.md` e `docs/RENTABILIDADE.md` atualizados. Pendente: avisar `@LindomarSSJ` para exibir mensagem própria no frontend para o novo `code`.
- **D2 (`BootstrapAdminEmail`)**: promoção de administrador no bootstrap (`backend/RadarPlural.Api/Program.cs`) agora atribui `PlanId = "plus"` (60 comparações/mês), sem criar exceção na regra de quota. Mantida a comparação `adminEmail.ToLowerInvariant()` sem `Trim()`, aguardando a issue H4 (`@Pemonition`).
- **TDD (RED → GREEN)**: RED registrado com **3 falhas esperadas** (`CompareStoryTests.RepeatedKeyWithoutReusableResultDoesNotRunAnotherComparison`, `ApiComparisonIntegrationTests.ReusedIdempotencyKeyAcrossDifferentStoriesReturns409ProblemDetails` e `ApiComparisonIntegrationTests.BootstrappedAdminReceivesPlusPlanAndCanRunMoreThanThreeComparisons`, contra 257 aprovados, 0 ignorados). Após a correção, GREEN com **260 testes .NET aprovados, 0 falhas e 0 ignorados** usando PostgreSQL 17 descartável (`INTEGRATION_DATABASE_URL`). `pwsh` não estava instalado neste ambiente Linux; os passos HTTP equivalentes a `scripts/Test-Comparisons.ps1` foram verificados contra `RadarPlural.Api` e base temporária `coreletter_demo_*`.

## Estado vigente — validação de 23/11/2026

A PR #38 foi aprovada e integrada em 19/11/2026 (`68d08dd`); a main consultada já inclui a PR #41 (`d3f4725`, retirada de denúncias de publicações ocultadas da fila). As pendências de aprovação da #38 citadas no histórico abaixo estão encerradas.

Trabalho local em `fix/validacao-local-20261123`: corrigidos alertas npm com Angular build 22.2.5/Vite 8.3.5 e compiler-cli 22.2.3 explícito; removido arquivo acidental de diff com nome inválido no Windows; bloqueada nova comparação gratuita quando uma chave de idempotência já usada não tem cache reutilizável. Mantido o contrato de indisponibilidade existente, sem IA paga ou cobrança real.

Validação executada **localmente** com PostgreSQL 17 descartável separado: **258 testes .NET aprovados, zero pulados**; builds Angular produção/desenvolvimento; auditoria npm online sem vulnerabilidades reportadas; 14 testes de vídeo; cenários HTTP de publicação, isolamento, moderação, cache, chave repetida e quota aprovados. Teste de regressão de idempotência registrado RED antes da correção e GREEN depois. Interface conferida em desktop 1280×900 e celular 390×844, sem overflow horizontal; cadastro, publicação/salvamento, comparação simulada, consumo 1→2→3 e bloqueio da quarta comparação observados.

Comandos, limites, evidências e roteiro reproduzível: [validação local](VALIDACAO-LOCAL-2026-11-23.md). Prompt reutilizável para outros projetos: [quatro ciclos de revisão](PROMPT-REVISAO-CONTINUA.md). As novas alterações ainda dependem de PR/CI/revisão antes do merge; não houve deploy. Docker segue indisponível e os feeds reais não foram testados nesta rodada. Alterações paralelas em documentos de aulas/Kubernetes foram preservadas fora deste trabalho.

## Decisão 0006 — monólito modular (17/11/2026)

Proposta do Davidy no grupo e aceita pelo Hugo: seguir com uma solução e um banco, com os módulos de negócio (Comunidade, Radar, Comparação, Planos e quota) em projetos e comunicação entre eles só por interface. Registro em `docs/decisoes/0006-monolito-modular.md`. **Nenhuma mudança estrutural até a entrega**; a extração da Comunidade do `Program.cs` e a regra entre módulos no `ArchitectureTests` ficam para depois da banca, nessa ordem. Mudança só de documentação.

## Histórico: integração revisada — 17/11/2026

Estado naquela data: `integracao/revisao-2026-11-17`, PR #38. Os merges foram preparados nessa branch e aguardavam revisão. Posteriormente a PR foi aprovada e integrada em 19/11; consulte o estado vigente acima.

Incluídos, com histórico original preservado:

| Branch / PR | Motivo |
| --- | --- |
| feat/deploy-render / #33 | Reunir entregas #24–#29 que ficaram fora da main: histórias, triagem, pipeline, planos/quota persistente e comparação simulada com tela conectada |
| feat/catalogo-fontes / #36 | Catálogo único de 30 fontes com curadoria registrada e correção do agrupamento entre veículos |
| test/api-cenarios-b08 / #32 | Cobrir filtros, paginação, proteção de origem e moderação com administrador |
| feat/video-hyperframes / #30 | Material de apresentação, proposta, tour do código e gerador de vídeo |

Conflito resolvido em `.github/workflows/ci.yml`, preservando a integração PostgreSQL e o fluxo administrativo. A junção do catálogo com o vídeo revelou teste de tour desatualizado: referências de `StoryClustering.cs` corrigidas e roteiro/documento/composição regenerados. Corrigida também a identificação de execução direta de `tour.mjs` no Windows usando `pathToFileURL`.

Validação do commit `933502d`: localmente, 246 testes .NET passaram e 12 de PostgreSQL foram pulados sem conexão; build Angular de produção e 14 testes do gerador passaram. Na [CI da PR](https://github.com/Pemonition/Coreletter/actions/runs/44131754030), **258 testes .NET passaram, zero pulados**, com PostgreSQL real descartável; passaram também cenários HTTP de administrador/origem, frontend, vídeo e imagens/execução em container. Não houve inspeção visual, renderização MP4 nem deploy nesta revisão. Docker local indisponível; tentativa de PostgreSQL local separado não iniciou (diretório pg_notify ausente), sem alterar o serviço PostgreSQL existente.

`npm ci` reportou dois alertas (um baixo e um alto); a consulta detalhada online falhou por rede/DNS. Auditoria offline sem alertas não substitui a consulta online. Não foi aplicado `audit fix --force` nem alterado lockfile.

Ficaram fora: `Pemonition` / #31 e `feat/questionnaire-collection` (coleta privada precisa conciliar catálogo, esquema e rotas com o coletor integrado); `claude/frontend-visual` (carrega esse radar); `feat/arquitetura-hexagonal-k8s` / #37 (conflitos e refatoração baseada numa estrutura anterior); `feat/componentizar-main-ts` (parte da tela antiga, perde o fluxo de histórias e introduz comparação sem endpoint conectado). Nenhuma branch foi apagada.

Pendências registradas naquela data: aprovação da #38 (concluída em 19/11) e revisão de leases/versão e idempotência antes de provedor pago. A correção de chave repetida em 23/11 fecha um desses caminhos; expiração, cancelamento e coordenação com provedor real ainda exigem revisão própria. A comparação permanece simulada. Nenhuma cobrança ou IA real foi ativada.

Data: 26/10/2026. Produto Coreletter; namespaces .NET e nome técnico npm ainda RadarPlural para preservar os contratos iniciais. Isso não representa uma segunda aplicação.

## Implementado

- API .NET 10 com PostgreSQL, autenticação cookie, publicação de links, feed paginado com filtros, exclusão pelo autor, salvamento privado, denúncia e ocultação administrativa.
- Angular integrado à API por proxy local, com estados de carregamento/erro/vazio e sem mocks silenciosos.
- Cálculos RN01/RN03 e reserva de quota em memória com testes. A regra financeira ainda não está conectada ao fluxo da aplicação.
- Scripts PowerShell, CI, acordo de equipe, backlog e instruções compartilhadas entre assistentes.

## Validação executada localmente

- Back-end: 21 testes aprovados em Release; zero avisos e erros de compilação.
- Front-end: build de produção aprovado; auditoria de dependências de produção sem vulnerabilidades reportadas no momento da consulta.
- Scripts PowerShell: análise sintática aprovada. Isso não comprova a execução de cada script.
- Revisão independente estática do cenário de integração e das consultas de isolamento.

## Publicação e validação remota

Repositório público: https://github.com/Pemonition/Coreletter. Base inicial: commit 86234ed. CI aprovada: https://github.com/Pemonition/Coreletter/actions/runs/40426458380. O job backend executou os 21 testes e o cenário scripts/Test-Api.ps1 com PostgreSQL real descartável: cadastro, publicação, exclusão negada a terceiro, salvamento idempotente/privado, denúncia, restrição de moderação e rejeição de entradas inválidas. O job frontend instalou pelo lockfile e compilou a produção. Isso não substitui o teste visual/manual do navegador nem verifica ocultação como administrador, que continua no roteiro B01/B08.

Convites com escrita enviados a ddanjos, LindomarSSJ e hikmiau; precisam de aceite. Dez issues abertas e atribuídas conforme docs/BACKLOG.md. E-mails pessoais da ficha não foram publicados. Git local usa endereço noreply da conta do tech lead.

## Limites

Docker Desktop não disponibilizou o engine local nas tentativas realizadas. Integração PostgreSQL foi aprovada na CI, mas uso completo no navegador e execução em outra máquina ainda precisam de validação. Não atribuir ao ambiente local a validação que ocorreu remotamente.

Não foram implementados Gemini real, scraping automático, comparação de fontes, assinatura persistente, pagamentos, transcrição ou publicação em redes. O domínio financeiro em memória não substitui uma reserva transacional no banco.

O código inicial foi produzido com assistência automatizada, não comprova contribuições individuais dos quatro alunos. Cada integrante deverá assumir suas tarefas, registrar commits próprios e explicar alterações e testes.

## Deploy de demonstração (27/10/2026, branch feat/deploy-render)

Preparação para Render gratuito descrita em `docs/decisoes/0001-deploy-render.md`: Dockerfile único (Angular servido pela API), `render.yaml` com PostgreSQL gratuito, migração `Inicial` no lugar de `EnsureCreated`, chaves de sessão no banco, porta via `PORT`, conversão de URL `postgresql://` com testes (RED com 2 falhas esperadas, depois GREEN). Localmente: 24 testes aprovados em Release com zero avisos e build Angular de produção aprovado. Docker não estava disponível localmente: imagem, migração em PostgreSQL vazio e `Test-Api.ps1` contra o container ficam com o job `container` da CI. A URL pública e o banco expiram conforme os limites do plano gratuito.

## Coletor de notícias (12/11/2026, branch feat/ingestao-rss, sobre feat/deploy-render)

Política em `docs/decisoes/0002-ingestao.md`. Novos projetos: `RadarPlural.Ingestion` (download seguro, parser RSS/Atom, normalização de URL, catálogo de fontes) e `RadarPlural.Worker` (console agendado pelo GitHub Actions). Migração `ItensFeed` (tabela `FeedItems`, URL única) e `GET /api/news` na API.

TDD registrado: RED com 62 falhas esperadas (`NotImplementedException`) e 24 aprovados; GREEN com 86. Catálogo de fontes: RED 9, GREEN 95. Endurecimento (pontuação, resumo curto): RED 2, GREEN 101. Teste de loopback na conexão já passou de primeira: a defesa existia, o teste a comprova. Final: 101 testes aprovados em Release, zero avisos.

Validado localmente com PostgreSQL 16 real e rede: API aplicou as migrações; coletor leu 7 fontes, gravou 200 itens; segunda execução gravou 0 (deduplicação); `/api/news` com filtros por tema e fonte e erro 400 para página inválida; resumos até 299 caracteres. g1 e Folha retornaram 403 ao robô identificado e foram retirados da lista. Ainda não executados: o workflow `ingestao.yml` no GitHub (só dispara da `main`; testar por *Run workflow*) e a gravação no banco do Render (depende do secret).

## Triagem e agrupamento (12/11/2026, branch feat/triagem-agrupamento, sobre feat/deploy-render)

Decisão 0003 (PR de documentação separada). `Triage` e `StoryClusterer`/`StoryReconciler` em `RadarPlural.Ingestion`; `StoryStore` no Worker; migração `TriagemHistorias` (status/motivo/marcas em `FeedItems`, tabela `Stories`); `GET /api/stories`; `/api/news` só com notícias aprovadas.

TDD: RED 33 falhas esperadas → GREEN 134. Segunda rodada com dados reais revelou 3 erros de agrupamento (encadeamento via "CEO", "GTA 6 + Xbox" juntando eventos diferentes, maiúscula após "?" tratada como nome) e guias de compra/resumo do dia passando: viraram 10 testes RED → GREEN 143. Regra "2 nomes próprios" removida por causa disso.

Validado com PostgreSQL 16 e feeds reais: ~200 notícias por coleta, ~50 descartadas (42 por caminho de afiliado), ~130 histórias, 12 com 2+ fontes. Reexecução mantém ids; divisão de história errada manteve o id na parte maior; zero histórias órfãs; contagens conferidas por SQL. Limitações: regra por palavras não entende sinônimos ("renuncia" × "deixa") e depende de nome próprio; mesma história com manchetes muito diferentes pode ficar separada (ex.: "Epic Games" × "Jogos grátis na Epic Games"); manchetes TODAS EM MAIÚSCULAS contam todas as palavras como nome.

## Escala desde o MVP (12/11/2026, branch feat/escala-pipeline, sobre feat/triagem-agrupamento)

Decisão `docs/decisoes/0004-escala-desde-o-mvp.md`. Projetos novos: `RadarPlural.Pipeline` (casos de uso e portas: `StageRunner`, `RetryPolicy`, `IStoryQueue`, `IAuditor`…) e `RadarPlural.Infrastructure` (adaptadores PostgreSQL: `PgStoryQueue`, e `FeedItemStore`/`StoryStore` movidos do Worker). Worker `--etapa`; API `/api/health/ready`, `--migrate-only`, `Database__MigrateOnStartup`, `RateLimit__PermitPerMinute`; `deploy/k8s`; `Dockerfile.worker`; `scripts/carga`.

TDD: executor RED 26 → GREEN (o teste "notícia nova devolve a história ao início" passou de primeira porque o SQL foi escrito antes do teste: registrado como tal). Teto de custo RED 13 → GREEN. Testes de arquitetura escritos depois (trava). Total **186 testes**, 7 de integração com PostgreSQL (ignorados sem `INTEGRATION_DATABASE_URL`; a CI define). Mutações conferidas: sem `SKIP LOCKED` o teste de concorrência falha 3/3; `maxReplicas: 9` estoura o teto; `Pipeline` dependendo de Npgsql quebra o teste de arquitetura.

Bug encontrado e corrigido: duas instâncias da API migrando juntas → uma cai. Linha de base de carga em 1 núcleo: ~480 req/s, p95 149 ms com 50 usuários, 0 erros.

## Regra de rentabilidade, versão básica (12/11/2026, branch feat/rentabilidade, sobre feat/escala-pipeline)

Projeto novo `RadarPlural.Domain` (Billing: RN01 quota, RN02 margem mínima, RN04 ponto de equilíbrio, porta `IUsageLedger`) e `PgUsageLedger` (RN03 reserva atômica). Migração `Rentabilidade` (`Members.PlanId`, `UsageMonths`, `UsageReservations`). Endpoints `/api/plans`, `/api/me/usage`, `/api/admin/members/{id}/plan`. API não inicia se um plano violar RN02 (verificado: Plus a R$ 7,06 derruba a inicialização).

TDD: regras RED 26 → GREEN; reserva RED 4 → GREEN; total 218 testes, 3/3 execuções. Mutação: sem `WHERE used < quota` o teste de 50 pedidos simultâneos falha. Feita por Hugo como base para o Davidy (B07) melhorar; o `UsageBudget` em memória antigo continua no código até a B05 trocar pelo ledger.

## Comparador simulado, versão básica (12/11/2026, branch feat/comparador-simulado, sobre feat/rentabilidade)

`ContractValidator` (contrato v1), `SimulatedAuditor`, `AuditStageHandler` (Worker `--etapa auditoria` agora funciona), `CompareStory` (cache 24 h + RN03 + devolução), `PgStoryReader`/`PgAuditStore`, migração `Comparacoes` (`StoryAudits` jsonb). API: `GET /api/stories/{id}/comparison`, `POST /api/comparisons`.

TDD: validador/auditor/etapa RED 19 → GREEN; caso de uso RED 8 → GREEN; teste de integração ponta a ponta escrito depois dos adaptadores. Total 247. Validado com feeds reais: 10 histórias corroboradas auditadas pela fila; usuário Grátis: 3 cobradas, 4ª 403, cache e idempotência sem cobrança dupla.

## Próxima sessão

1. Aceitar convites, conferir CI e executar B01 com PostgreSQL na máquina dos integrantes.
2. Corrigir os problemas observados antes de novas funcionalidades.
3. Hugo e Davidy definem contrato de comparação B04; Lindomar e Henrique executam tarefas pequenas do backlog, com revisão.
4. Registrar RED/GREEN nas próximas regras para evidenciar TDD; não inventar evidência retroativa.
5. Coletor: revisar a política 0002 na PR; depois do merge, criar o secret INGESTAO_DATABASE_URL e rodar o workflow manualmente. Próximos passos do produto: agrupar a mesma notícia de veículos diferentes (base da comparação B04/B05) e tela do feed de notícias.

Nunca colocar chaves ou dados privados neste arquivo. Atualizar o estado quando uma limitação for resolvida.


## QA frontend — 2026-12-01

Branch `fix/frontend-qa-20261201`: contraste de botões separado do papel, cartões de planos corrigidos, espaço de rolagem reservado, respostas atrasadas de filtros ignoradas e entrada direcionada ao radar. Critérios e pendências em `QA-FRONTEND-2026-12-01.md`. Não presume merge/deploy nem conclusão da issue 67.

## Complemento da issue 67 — 2026-12-01

Branch `feat/demo-plans-20261201`: script `Prepare-DemoPlans.ps1` autentica administrador e prepara/verifica contas fictícias Free/Plus via API, sem senha no Git; planos exibem quota/uso e limites da demonstração; temas Plus recolhidos para Free. Critérios, execução e pendências em `QA-67-ACEITACAO.md`. Testes do script em servidor fictício passaram; contas no Render e revisão visual ainda pendentes.


## Aparência acessível — branch de 02/12/2026

`fix/appearance-accessibility-20261202` parte da main após as PRs #71/#72/#73. Preserva cards/player de Davidy e gradientes; painel Aparência passa a `<dialog>.showModal()`, fundo inerte, fechamento/retorno do foco, estados textuais e reflow mobile. Feedback do ZIP e issues #67/#70 conciliado sem copiar o chat; critérios, testes e decisões pendentes em `QA-APARENCIA-2026-12-02.md`. Não muda API, quota, acesso público, contas ou deploy. Testes de navegador usam somente API fictícia.


## Esportes e cobertura de vídeo — branch de 02/12/2026

`feat/sports-interest-coverage-20261202`: catálogo versionado `topics.json`, Esportes com feeds ESPN/RTP, filtros dinâmicos e seletor de candidatos `PgVideoCandidates` priorizando temas seguidos/menos atendidos. Mantém lote, idade, cooldown e claim. Sem migração, API incompatível, novas APIs pagas ou render por usuário. Critérios, extensão e limites em `INTERESSES-E-COBERTURA.md`. 286 testes .NET passaram com PostgreSQL descartável; os dois feeds passaram no Worker dry-run. Nenhum deploy, ingestão em produção ou MP4 novo produzido nesta validação. Administração/premium fica para incremento posterior: código base já existe em Admin.cs.
## Feed compacto e temas — branch `feat/professor-feed-density-20261202`

- Linha do tempo antes das histórias; oito notícias inicialmente visíveis e controle para expandir/recolher. Manchetes das fontes ficam dentro de `<details>`, com a contagem exposta no resumo.
- Os temas Jornal, Editorial, Streaming, Oceano e Pôr do sol alteram a composição dos cards além das cores. Preserva o comportamento responsivo e modo de cores forçadas.
- Escopo em `frontend/src/app/feed.ts`, `frontend/src/app/story.ts` e `frontend/src/styles.css`. Sem mudanças de API.
- Validação local: `git diff --check` passou. Build/testes Angular não foram executados nesta entrega; revisar visualmente e conferir filtros, comparação, teclado e mobile antes do merge.
- A apresentação TCC está em `docs/apresentacao/Coreletter-Apresentacao-TCC-2026-12.pptx` na cópia local; não faz parte desta branch de código. Rascunhos de outras sugestões permanecem em arquivo local fora do repositório.


## Guia de primeiro acesso e filtros — branch de 02/12/2026

`fix/first-use-guide-and-topic-filters-20261202` parte de `7b29fe8` após PRs #75/#76/#77. Recupera carga de `/api/topics` em Hoje (regressão reproduzida), preservando a timeline compacta, e adiciona guia nativo opcional na primeira visita à raiz, reabrível em Como usar. Sem vídeo obrigatório, tracking, alteração de API/papéis/preço ou interferência no trabalho de likes/insights do Davidy (#78). Critérios, avaliação dos ZIPs sem copiar chat e evidências em `PRIMEIRO-ACESSO-E-REGRESSAO-2026-12-02.md`. Roteiro reforça Worker/moderação; grupo relata apresentação em 03/12, a confirmar. Sem deploy comprovado.


## Revisão prévia da comunidade — 2026-12-03

Hugo autorizou concluir também tarefas de Davidy e integrar/publicar após validação.
Submissões começam pendentes; autor acompanha estado e motivo em Minhas publicações.
Apenas administrador ativo no banco aprova ou recusa com motivo obrigatório; decisão
já concluída retorna conflito. Público/salvos/curtidas/denúncias excluem pendentes.
Migração preserva conteúdo antigo e o coloca na fila, sem aprovação presumida.
RSS/vídeos não são afetados. Scripts de API e seed respeitam aprovação explícita.
Critérios/impacto: docs/MODERACAO-PREVIA.md. Testes HTTP PostgreSQL de aprovação,
isolamento, recusa e revogação: 3 aprovados. Suite local 301/301, frontend 18/18 + development e QA Edge sintético aprovados;
CI backend/frontend/video/container verdes. Publicação ainda pendente neste registro; não equivale a revisão humana do conteúdo de produção.


## Entrega e operação — 2026-12-03

PRs #90–#105 integradas com checks verdes; Render confirmou main 831d96f. Seis issues concluídas; #82 e #51 continuam abertas. Evidências completas em ENTREGA-2026-12-03.md. Produção tem três perfis NOLOGIN e propriedade restrita das tabelas, mas conexões runtime ainda antigas. Próximo operador deve introduzir credenciais privadas, configurar certificado e só então executar rotação controlada; não inferir que suporte no código significa proteção ativa. Quatro vídeos novos salvos sem falhas, áudio AAC confirmado em amostra pública.


## Runtime cutover — 2026-12-03

PR #108 merged as 6683fb7; API runtime confirmed in Render/Neon and public smoke passed. Worker run47232346460 completed 4/4 videos with zero failures using the replaced secret. Audit47232340067 failed before aggregate output; narrow SQLSTATE diagnostics are being added without expanding permissions. Certificate, USB recovery and session rotation remain pending; see SECURITY-CUTOVER-HANDOFF-2026-12-03.md.
