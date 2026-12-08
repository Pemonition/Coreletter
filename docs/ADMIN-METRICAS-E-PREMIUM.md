# Painel administrativo: validação, métricas por tema e benefícios Plus

Continuação de `docs/INTERESSES-E-COBERTURA.md` ("Próximo incremento administrativo/premium").
Este documento **não altera código**: registra a validação do que já existe e propõe o próximo incremento.
Nenhuma cobrança real é ativada; todos os valores de receita continuam hipotéticos (`revenue.hypothetical = true`).

## 1. Validação do que já existe (08/12/2026)

Executado em branch a partir de `origin/main` (`d4a0bf1`), PostgreSQL 17 descartável em contêiner local:

```
INTEGRATION_DATABASE_URL=postgres://… dotnet test backend/RadarPlural.Tests \
  --filter "FullyQualifiedName~Admin|FullyQualifiedName~VideoCoverage"
# Aprovado: 16, Com falha: 0, Ignorado: 0
```

Confirmado pelos testes e pela leitura de `backend/RadarPlural.Api/Admin.cs` / `frontend/src/app/admin.ts`:

| Comportamento | Onde | Situação |
|---|---|---|
| Anônimo e membro comum recebem 401/403 em `/api/admin/*` | `AdminAreaRejectsAnonymousAndCommonMembers` | ✅ |
| Papel `admin` no cookie **e** `IsAdmin` conferido no banco a cada pedido (rebaixamento vale na hora) | filtro do grupo `/api/admin` | ✅ |
| Listar/filtrar membros e trocar Free ↔ Plus | `AdminListsFiltersAndChangesPlanOfMembers` | ✅ |
| Promover outro admin; impedir auto-rebaixamento | `AdminPromotesOthersButCannotRemoveOwnAccess…` | ✅ |
| `BootstrapAdminEmail` promove várias contas e dá Plus | `BootstrapListPromotesEveryExistingAccountAndGivesPlus` | ✅ |
| Estatísticas: membros, planos, uso de quota, coleta, histórias, vídeos prontos, interesses e notícias por tema | `StatsSummarizeMembersPlansUsageAndContent` | ✅ |
| Seleção de vídeos por demanda/revezamento de tema | `VideoCoverageTests` | ✅ |

**Não validado nesta execução:** o painel na instância de demonstração/produção (exige login de administrador
com credencial real — fica para a equipe) e o visual do painel em navegador.

## 2. Lacunas de dados para métricas por tema

O `/api/admin/stats` atual mostra **demanda** (membros por tema) e **oferta bruta** (notícias triadas por tema),
mas não mostra se a demanda é atendida. Lacunas encontradas no modelo:

1. `StoryVideoAssets` não tem `CreatedAt`/`QueuedAt`: não dá para medir quanto tempo uma história esperou na fila.
2. Falha de vídeo sobrescreve `GeneratedAt` e o estado: não há histórico nem contagem de falhas por motivo.
3. `Stories` não registra quando atingiu duas fontes (`SourceCount >= 2`): o "relógio" da espera começa no ar.
4. Saúde por fonte (HTTP falho, zero entradas) aparece só nos logs do Worker, não no banco.

## 3. Proposta de indicadores por tema (janela explícita: 7 ou 30 dias, fuso America/Sao_Paulo)

| Indicador | Cálculo | Precisa de migração? |
|---|---|---|
| Membros seguindo | `count(MemberInterests)` por `Topic` | Não (já existe) |
| Notícias triadas / descartadas | `FeedItems` por `Topic` e `Status` na janela | Não |
| Histórias corroboradas | `Stories` com `SourceCount >= 2` e `LastPublishedAt` na janela, por `Topic` | Não |
| Vídeos prontos / falhos | `StoryVideoAssets` ⨝ `Stories` por `Topic` e `Status` | Não (contagem atual, sem histórico) |
| **Cobertura** | vídeos prontos ÷ histórias corroboradas do tema | Não |
| **Tema sem cobertura** | tema com membros > 0 e 0 histórias corroboradas na janela (alerta) | Não |
| Espera até o vídeo (mediana, p90) | `GeneratedAt − QueuedAt` dos vídeos prontos | Sim: `QueuedAt` |
| Falhas por motivo | tabela `StoryVideoAttempts (StoryId, Status, Reason, At)` só com código de erro curto, sem conteúdo | Sim |
| Fontes do tema acessíveis | última coleta com sucesso por fonte ≤ 24 h | Sim: `SourceRuns` ou gravar resultado da coleta |

Recomendação de fatiamento (cada item = 1 PR pequeno com teste em PostgreSQL descartável):

1. **Sem migração:** novo bloco `coverageByTopic` no `/api/admin/stats` (5 primeiras linhas da tabela) + tabela no painel com alerta "sem cobertura". Maior valor imediato, risco baixo.
2. Migração `QueuedAt` (nullable, preenchido no enfileiramento) + mediana/p90 de espera.
3. Histórico de tentativas de vídeo e saúde de fonte.

Decisões continuam baseadas em dados **agregados**; nenhum indicador expõe e-mail ou interesse individual.

## 4. Benefícios Plus com teto de custo

Margem atual do Plus pelas hipóteses de `PlanCatalog` (números hipotéticos do TCC):

- Preço R$ 9,90; custo variável máximo = 60 comparações × R$ 0,08 + R$ 0,50 entrega = **R$ 5,30**.
- Margem mínima exigida (RN02) = 25% → custo variável permitido ≤ **R$ 7,43**.
- **Folga para novos benefícios: ≈ R$ 2,13 por assinante Plus/mês.** Qualquer benefício novo deve caber nesse teto,
  e a API já se recusa a iniciar se um plano violar a margem — o custo do benefício deve entrar em `MaxVariableCost`.

Candidatos (propostas, não implementados):

| Benefício | Custo estimado | Teto proposto | Observação |
|---|---|---|---|
| Boletim personalizado por e-mail com horário escolhido | já coberto pela entrega R$ 0,50 | 1 envio/dia | Reaproveita histórias existentes; sem render por usuário |
| Resumo aprofundado com referências | ~1 comparação cada | conta na quota de 60 | Não cria quota paralela |
| Alerta quando tema seguido ganha história corroborada | ~0 (consulta) | 5 alertas/dia | Depende do indicador de cobertura (fatia 1) |

Princípios mantidos: Esportes e demais temas seguem no Free; qualidade das fontes e referências não são exclusivas
do pago; assinatura não é selo de verdade; vídeo continua conteúdo compartilhado (sem render por usuário);
autorização sempre conferida no servidor. Pagamento real continua fora de escopo e exige decisão da equipe.

## 5. O que a equipe precisa decidir

- Validar o painel `/admin` na instância de demonstração com uma conta admin real (Free → Plus → Free de uma conta de teste).
- Aprovar a fatia 1 (`coverageByTopic`, sem migração) para implementação.
- Confirmar se os benefícios Plus acima entram no roadmap pós-TCC e ajustar as hipóteses de custo.
