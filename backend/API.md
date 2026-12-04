# Contrato API
Base `/api`; autenticação cookie HttpOnly (proxy Angular para http://localhost:5080). JSON camelCase. Erros `{error:string}`; validação HTTP400; não autenticado401; sem permissão403.
Documentação interativa: abra `/docs` com a API rodando (ex.: http://localhost:5080/docs). O contrato OpenAPI fica em `/openapi/v1.json`.

## Interesses v1

A especificação está em [`docs/contratos/interesses-v1.md`](../docs/contratos/interesses-v1.md). As rotas abaixo incluem interesses persistidos, feed personalizado e metadados dos vídeos HyperFrames; a migração `StoryVideoAssets` é aplicada pelo fluxo normal da API. `/stories` continua público e sem personalização.

- GET /topics -> {items:[{id,label}]}; público; catálogo do `SourceCatalog.Areas`.
- GET /me/interests -> {topics:[string]}; autenticado; lista vazia quando ainda não há seleção.
- PUT /me/interests {topics:[string]} -> {topics:[string]}; autenticado; substitui o conjunto completo, deduplica IDs, normaliza espaços/caixa e aceita `[]` para limpar. Tema desconhecido, item inválido ou lista com mais IDs que o catálogo retorna 400 sem alteração parcial.
- GET /me/feed?page=1&pageSize=12&minSources=2 -> {mode,topics,items:[StoryFeedItem],page,pageSize,total}; autenticado; usa os temas da sessão; sem temas usa o feed geral. `minSources` nunca fica abaixo de 2; pageSize máx. 24. Cada item inclui fontes e `video:{status,url,durationSeconds,transcript,generatedAt}`. Sem ativo, status `not_generated`.
- GET /videos/{storyId} -> `video/mp4` com suporte a Range; público, retorna 404 quando o MP4 ainda não foi gerado ou expirou.

Geração: `.github/workflows/ingestao.yml` reutiliza o secret existente `INGESTAO_DATABASE_URL`, coleta histórias e executa o worker `--gerar-videos --lote 4` no runner Linux com HyperFrames via Docker. O worker só processa histórias com ao menos duas fontes distintas, cria vídeo vertical de manchetes/nomes (sem narração factual), limita cada MP4 a 3 MiB e remove arquivos locais temporários. Os bytes ficam na tabela `StoryVideoAssets` do PostgreSQL existente e são removidos após 72 horas. Sem o secret, a coleta fica em dry-run e a geração de vídeos é ignorada.

- POST /auth/register {email,password,displayName} -> 200 {id,email,displayName,isAdmin}; senha >=10 caracteres. Login automático.
- POST /auth/login {email,password} -> mesmo DTO.
- POST /auth/logout ->204
- GET /auth/me -> DTO ou401
- GET /posts?page=1&pageSize=20&topic=&type= -> {items:[Post],page,pageSize,total}; público. type: article,podcast,music. topic texto.
- GET /posts/saved -> {items:[Post],page:1,pageSize:100,total}; autenticado.
- POST /posts {url,title,topic,type,comment} ->201 Post
- DELETE /posts/{id} ->204 proprietário
- PUT /posts/{id}/save ->204 (idempotente)
- DELETE /posts/{id}/save ->204
- POST /posts/{id}/reports {reason} ->204
- GET /moderation/reports -> [{id,postId,reason,createdAt}] administrador
- PUT /moderation/posts/{id}/hide ->204 administrador
- GET /health -> 200 {status:"ok"} (vivo; não consulta o banco). GET /health/ready -> 200 {status:"ready"} ou 503 {status:"unavailable"} (pronto; consulta o banco em até 2 s). Usados pelas sondas do Kubernetes (deploy/k8s).
- GET /plans -> {assumptions:{costPerComparison,deliveryCostPerPaid,minimumMargin,maxFreeCostPerUser,fixedMonthlyCost,hypothetical},plans:[{id,name,monthlyPrice,monthlyComparisons,maxVariableCost,margin|null,minimumPrice|null,breakEvenSubscribers|null}]}; público. Regras RN01–RN04 (RadarPlural.Domain/Billing).
- GET /me/usage -> {planId,planName,month,used,quota}; autenticado. month = AAAA-MM em UTC.
- Área /admin/*: exige papel admin no cookie E `Members.IsAdmin = true` no banco a cada pedido (rebaixar vale na hora; 403). Limite de 60 pedidos/min por IP. Guia: docs/PAINEL-ADMIN.md.
- GET /admin/members?page=1&pageSize=25&search=&plan=&isAdmin= -> {items:[AdminMember],page,pageSize,total,month}; search busca nome ou e-mail (sem diferenciar maiúsculas); pageSize máx. 100; mais recentes primeiro (contas sem data no fim).
- PUT /admin/members/{id}/plan {planId} -> 204; admin; 400 plano inexistente; 404 membro. Sem pagamento real no TCC.
- PUT /admin/members/{id}/admin {isAdmin} -> 204; admin; 400 isAdmin ausente ou `code:"auto_rebaixamento"` (ninguém remove o próprio acesso); 404 membro. Quem é promovido precisa sair e entrar de novo.
- GET /admin/stats?days=30 -> indicadores do painel (days entre 7 e 90; dias no fuso America/Sao_Paulo): members {total,admins,newLast7Days,newLastDays,withoutSignupDate,withInterests,byPlan[{planId,planName,count}]}, revenue {hypothetical:true,payingMembers,monthlyRecurring,estimatedVariableCost,estimatedMargin,breakEvenSubscribers}, usage {month,comparisonsUsed,quotaTotal,activeMembers,byPlan[...]}, signupsByDay/comparisonsByDay [{date,count}], collectionByDay [{date,kept,discarded}], content {feedItemsLastDays,discardedLastDays,stories,corroboratedStories,comparisons,videosReady,lastCollectedAt}, interests [{topic,label,members}], newsByTopic [{topic,label,count}], topSources [{sourceName,kept,discarded}], community {posts,hiddenPosts,openReports,savedPosts}. Só agregados; nenhum dado pessoal.
- GET /stories/{id}/comparison -> {comparison:ComparisonV1,outdated} ; público; 404 {code:"ainda_nao_comparada"}.
- POST /comparisons {storyId} [Idempotency-Key: uuid] -> 200 {comparison:ComparisonV1,usage:{units,fromCache}}; autenticado. 400 entrada_invalida (menos de 2 fontes); 403 quota_esgotada (RN01); 404 historia_inexistente; 409 chave_reutilizada (ProblemDetails com code quando Idempotency-Key já foi usada sem cache reutilizável); 503 provedor_indisponivel (quota devolvida). Mesma versão comparada nas últimas 24 h volta do cache sem gastar quota. Formato: docs/contratos/comparacao-v1.md.
- GET /news?page=1&pageSize=20&topic=&source= -> {items:[NewsItem],page,pageSize,total}; público; só notícias aprovadas na triagem; pageSize máx. 50; ordem por publicação (ou coleta) decrescente. topic exato (ex.: tecnologia, geral); source = id da fonte em fontes.json.
- GET /stories?page=1&pageSize=20&topic=&minSources=1 -> {items:[Story],page,pageSize,total}; público; ordem pela notícia mais recente. minSources=2 mostra só histórias corroboradas por 2+ veículos.
AdminMember: {id,email,displayName,planId,planName,isAdmin,createdAt|null,usedThisMonth,quota,interests}. createdAt é null para contas anteriores à migração MembroCriadoEm.
Post: {id,url,title,topic,type,comment,authorId,authorName,createdAt,isSaved}.
Story: {id,title,topic,status,sourceCount,itemCount,firstPublishedAt,lastPublishedAt,items:[{id,sourceId,sourceName,url,title,publishedAt|null}]}. title = manchete mais antiga do grupo. Agrupamento automático (docs/decisoes/0003); pode errar.
NewsItem: {id,sourceId,sourceName,topic,url,title,summary,publishedAt|null,collectedAt}. Texto puro, já higienizado; summary até 300 caracteres. Coletado pelo RadarPlural.Worker (docs/decisoes/0002-ingestao.md).
Sem comparação IA nesta entrega. A API não baixa links enviados por usuários; só o Worker acessa a rede, e apenas fontes da lista aprovada.

## Curtidas v1

Curtida discreta em histórias, notícias da linha do tempo e descobertas da comunidade. Uma curtida por pessoa e conteúdo (curtir de novo não soma). Tabela `ContentLikes` (migração `CurtidasConteudo`); `kind` ∈ `story` | `news` | `post`. Não altera nenhuma listagem existente: o front consulta o lote dos cards que renderizou.

- GET /likes?kind=story|news|post&ids=guid,guid,... -> {items:[{id,count,liked}]}; público (visitante recebe `liked:false`). 1 a 50 ids distintos; `kind` ou `ids` inválidos retornam 400. Ids sem curtida voltam com `count:0`.
- PUT /likes/{kind}/{id} -> 200 {id,count,liked:true}; autenticado; idempotente. 404 se o alvo não existe (post oculto e notícia descartada contam como inexistentes) ou `kind` desconhecido.
- DELETE /likes/{kind}/{id} -> 200 {id,count,liked:false}; autenticado; idempotente.
- Curtidas são apagadas junto com a conta (cascata). `TargetId` não tem chave estrangeira (aponta para 3 tabelas): curtidas de post excluído ficam órfãs e invisíveis.


## Revisão prévia da comunidade (#79)

`POST /api/posts` cria uma submissão `pending`, inclusive para administradores.
`GET /api/posts/mine?page=1&pageSize=20` exige login e retorna somente as próprias
submissões, com `moderationStatus`, `moderationReason`, `reviewedAt` e `hidden`.
Feed, salvos, denúncias e curtidas aceitam apenas publicações aprovadas e visíveis.

Administradores ativos no banco podem consultar
`GET /api/moderation/submissions?status=pending&page=1&pageSize=20` e decidir via
`PUT /api/moderation/submissions/{id}/decision`, JSON
`{"decision":"approved"}` ou `{"decision":"rejected","reason":"Motivo da recusa"}`.
Recusa exige motivo entre 5 e 1000 caracteres; revisão concorrente/repetida recebe
409 e não substitui a primeira decisão. Papel revogado no banco recebe 403 mesmo
com cookie antigo. A migração preserva conteúdo legado, mas exige revisão antes de
voltar ao feed. Mais detalhes: `docs/MODERACAO-PREVIA.md`.


## Referências de notícias (Plus)

- GET /news/{id}/reference?accessedOn=AAAA-MM-DD -> {text,standard,needsReview,missingFields,warnings}; autenticado e `Members.PlanId == "plus"` conferido no banco a cada pedido. Admin não tem bypass de plano. Apenas `FeedItems.Status == "triado"`; notícia inexistente/descartada retorna 404.
- 401 sem sessão/membro; 403 `code:"plus_required"` para Free; 400 data ausente/inválida; 422 link inválido no registro. `Cache-Control: no-store`, `Vary: Cookie` e rate limit `api`. Não modifica quota nem dados persistidos.
- `accessedOn` é a data de consulta à fonte confirmada pelo leitor, não a hora de geração. Formato ISO; mínimo 1900; máximo dia UTC seguinte (acomoda fusos adiantados). A UI limita ao dia local atual.
- Formata os metadados armazenados; não baixa a URL. `standard` é `ABNT NBR 6023:2025`; resultado é rascunho (`needsReview:true`) pois autoria/local/edição não são coletados. Data de publicação ausente recebe marcador explícito para completar; nunca usa data de coleta. Guia e fontes: `docs/REFERENCIAS-ABNT.md`.
