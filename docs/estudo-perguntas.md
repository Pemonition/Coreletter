# Guia de estudo — perguntas prováveis sobre o Coreletter

Use este material para ensaiar a explicação do código. As referências apontam para arquivos e linhas da versão consultada; confirme-as novamente se a branch mudar.

**Estado e limites:** em 2026-11-30, a demo pública no Render respondeu `200 ready` em `/api/health/ready`; `/api/stories?minSources=2&page=1&pageSize=1` retornou 86 histórias, e a primeira tinha três fontes. Isso confirma API e banco acessíveis naquele momento. O comparador implementado continua simulado (`backend/RadarPlural.Infrastructure/SimulatedAuditor.cs:15-18`); os valores dos planos são hipóteses acadêmicas (`backend/RadarPlural.Domain/Billing/Catalog.cs:3-15`). A configuração Kubernetes é declarativa e não prova que exista um cluster ativo.

## 1. Backend e API

### 1.1 O que o backend entrega?

A API ASP.NET Core atende cadastro e login, feed de publicações, notícias coletadas, histórias agrupadas, salvamentos, denúncias, moderação, planos e comparação de fontes. Os endpoints estão concentrados em `backend/RadarPlural.Api/Program.cs:171-408`.

### 1.2 Como as senhas e as sessões são tratadas?

O cadastro guarda o hash criado por `PasswordHasher<Member>`; o login verifica esse hash. A sessão usa cookie `HttpOnly`, `SameSite=Strict`, expiração de oito horas e `Secure` sempre fora do ambiente de desenvolvimento (`Program.cs:49-68`, `171-197`).

### 1.3 Onde são aplicadas as permissões?

No servidor. Excluir uma publicação exige que `AuthorId` corresponda ao usuário autenticado; as rotas de moderação exigem o papel `admin` (`Program.cs:287-295`, `399-408`). A interface não é a autoridade final para essas decisões.

### 1.4 Como a API reduz risco de requisição cross-site?

Além das propriedades do cookie, um middleware rejeita mutações cujo cabeçalho `Origin` não corresponda ao host da requisição (`Program.cs:90-102`).

### 1.5 Como são limitadas chamadas excessivas?

Há uma janela fixa por endereço IP, com padrão de 60 requisições por minuto e resposta `429` ao exceder o limite. Rotas aplicam a política `api` (`Program.cs:71-85`; exemplos em `211-240` e `269-319`).

## 2. Frontend

### 2.1 Como a aplicação Angular inicia?

O frontend usa um componente standalone `App`, importa `CommonModule`, `FormsModule` e `ComparisonPanel`, e inicializa com `bootstrapApplication` (`frontend/src/main.ts:56-60`, `409`).

### 2.2 Como o frontend chama o backend?

Um método `api` central usa `fetch` em `/api`, envia credenciais same-origin e converte falhas de conexão ou respostas HTTP em erros visíveis (`frontend/src/main.ts:106-120`).

### 2.3 Como a tela lista histórias corroboradas?

Ela consulta `/stories` com `minSources=2`, paginação e filtro por tema, depois guarda a resposta no estado da tela (`frontend/src/main.ts:145-157`).

### 2.4 Como o frontend evita cobrar uma comparação que já existe?

Primeiro consulta a comparação pública existente. Só se ela não estiver disponível e houver usuário autenticado envia `POST /comparisons`, com uma chave `Idempotency-Key`; a resposta atualiza o aviso de uso (`frontend/src/main.ts:230-260`). A API e o ledger ainda validam a chave no servidor.

### 2.5 O que a pessoa vê no resultado?

A tela identifica comparações simuladas, resume concordâncias e divergências, mostra trechos de evidência com a fonte e apresenta as limitações (`frontend/src/comparison-panel.html:1-23`).

## 3. Banco de dados e persistência

### 3.1 Qual camada define o modelo persistido?

`AppDb` é o `DbContext` do EF Core e declara conjuntos para membros, publicações, salvamentos, denúncias, itens de feed, histórias, auditorias e uso mensal (`backend/RadarPlural.Api/Domain.cs:7-18`).

### 3.2 Que restrições evitam duplicidade ou relações inválidas?

O e-mail do membro tem índice único; salvamentos usam chave composta `(MemberId, PostId)`; denúncias apontam para uma publicação e são removidas em cascata com ela (`Domain.cs:22-25`).

### 3.3 Como notícias coletadas são organizadas?

`FeedItems` guarda URL, fonte, tema, título, resumo, data e estado. A URL tem índice único para deduplicar; `Story` agrupa itens relacionados e tem índices para publicação e fila (`Domain.cs:27-55`, `209-265`).

### 3.4 Como são persistidos uso e idempotência?

`UsageMonth` tem chave `(MemberId, Month)` e restrição para `Used >= 0`; `UsageReservation` usa a chave idempotente como chave primária e registra membro, mês e estado (`Domain.cs:57-71`, `235-247`).

### 3.5 Como o esquema evolui?

As migrações versionadas pertencem ao projeto da API. A API chama `Database.MigrateAsync`; em Kubernetes há um job de migração separado para evitar que várias réplicas migrem ao mesmo tempo (`Program.cs:115-129`; `deploy/k8s/02-migrate-job.yaml:1-30`).

## 4. Rentabilidade, planos e quotas

### 4.1 Quais são os planos atuais no código?

O catálogo define Free, com 3 comparações mensais, e Plus, com 60 por R$ 19,90. O próprio código marca os valores de custo como hipóteses para o TCC, não como preços confirmados (`backend/RadarPlural.Domain/Billing/Catalog.cs:3-19`).

### 4.2 Como é calculada a margem mínima?

O custo variável de pior caso multiplica a quota pelo custo de cada comparação e soma entrega no plano pago. A margem é `(preço - custo variável) / preço`; `Check` rejeita preço ou quota inválidos e planos abaixo da margem definida (`backend/RadarPlural.Domain/Billing/Plans.cs:19-42`).

### 4.3 Como o código calcula preço mínimo e ponto de equilíbrio?

O preço mínimo divide o custo variável por `1 - margem mínima` e arredonda para cima em centavos. O ponto de equilíbrio divide o custo fixo pela contribuição por assinante e arredonda para cima (`Plans.cs:27-49`). Os testes documentam hipóteses de R$ 7,07 de preço mínimo e 55 assinantes no cenário atual (`backend/RadarPlural.Tests/ProfitabilityTests.cs:26-27`, `53-63`).

### 4.4 Como é aplicada a quota mensal?

`UsageRules` permite a operação apenas enquanto `usedThisMonth < MonthlyComparisons` e forma o mês em UTC, para não depender do fuso do usuário (`Plans.cs:53-63`).

### 4.5 Quando uma comparação gasta ou devolve uma unidade?

Uma comparação em cache da mesma versão, com menos de 24 horas, não consome quota. Caso contrário, o uso é reservado antes de chamar o auditor, liquidado no sucesso e liberado se o auditor falhar (`backend/RadarPlural.Pipeline/Comparison/CompareStory.cs:10-42`; `backend/RadarPlural.Infrastructure/PgUsageLedger.cs:11-57`, `60-82`).

## 5. Deploy e infraestrutura

### 5.1 O que o Compose prepara para desenvolvimento local?

`compose.yaml` declara PostgreSQL e API, com dependência do banco saudável, portas locais e healthcheck (`compose.yaml:3-34`). Isso permite levantar a stack local; não significa que ela esteja ativa em produção.

### 5.2 O que está configurado para Render?

`render.yaml` descreve um banco PostgreSQL e um serviço Docker, liga a conexão por variável de ambiente e define `/api/health` como health check (`render.yaml:2-26`). Além disso, em 2026-11-30, consultas externas ao health endpoint e à API de histórias confirmaram disponibilidade e dados naquele momento; isso não substitui a verificação do painel para detalhes internos do serviço.

### 5.3 O que a integração contínua verifica?

O workflow configura PostgreSQL descartável, executa testes .NET, compila o frontend e constrói as imagens da API e do Worker (`.github/workflows/ci.yml:12-39`, `79-80`, `93-129`). A existência do workflow não prova que uma execução específica passou.

### 5.4 Como funciona a coleta agendada?

O workflow de ingestão está programado para rodar a cada três horas. Sem o segredo de banco, a própria configuração avisa que executa somente `--dry-run`, sem gravar (`.github/workflows/ingestao.yml:1-29`).

### 5.5 O que os manifests Kubernetes propõem?

Eles definem duas réplicas iniciais da API, um HPA com máximo de cinco, um job de migração e um CronJob para coleta (`deploy/k8s/10-api.yaml:10-82`, `02-migrate-job.yaml:1-30`, `20-coletor-cronjob.yaml:1-29`). São manifests do projeto; não comprovam um cluster implantado ou em execução.

## 6. Testes e evidências

### 6.1 Como as regras financeiras são testadas?

`ProfitabilityTests` cobre custo variável, margem, preço mínimo, validação de planos, ponto de equilíbrio, fronteira da quota e mês UTC (`backend/RadarPlural.Tests/ProfitabilityTests.cs:7-90`).

### 6.2 O que os testes de integração verificam no PostgreSQL?

Os testes usam `INTEGRATION_DATABASE_URL` e uma fixture PostgreSQL; por exemplo, a fila de histórias testa reivindicação concorrente e recuperação de lease (`backend/RadarPlural.Tests/PgStoryQueueTests.cs:11-46`, `92-150`).

### 6.3 Há teste para chave de idempotência reutilizada?

Sim. O teste envia a mesma chave para histórias diferentes e espera `409 Conflict` com código `chave_reutilizada` (`backend/RadarPlural.Tests/ApiComparisonIntegrationTests.cs:132-169`).

### 6.4 Há testes que confirmam os limites da comparação?

Os testes verificam remoção de citações inventadas, evidência insuficiente, limites obrigatórios e saídas determinísticas; também verificam reserva, cache e liberação de quota (`backend/RadarPlural.Tests/ComparisonTests.cs:47-115`, `256-292`).

### 6.5 O que ainda precisa ser dito sobre evidência de execução?

O workflow define o que a CI deve executar (`.github/workflows/ci.yml:1-129`), mas uma configuração não é prova de uma execução recente. Para afirmar que a branch está verde, abra a execução correspondente no GitHub e cite seu resultado; não deduza isso apenas do YAML ou de registros históricos.
