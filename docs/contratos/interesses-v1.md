# Contrato de interesses v1

**Estado:** contrato existente na main; extensão compatível de esportes e catálogo versionado na branch de 02/12/2026, aguardando revisão/publicação.

**Data:** 2026-11-30

**Fonte do catálogo:** `RadarPlural.Ingestion/topics.json`, incorporado ao assembly por `TopicCatalog` e exposto por `SourceCatalog.Areas`.

## Objetivo

Permitir que cada membro autenticado escolha assuntos para personalizar sua experiência. A preferência pertence à conta autenticada, pode ser lida, substituída ou apagada pelo próprio membro e nunca é aceita com base em um ID de usuário enviado pelo cliente.

Este contrato define a API e o modelo persistido. A implementação não altera o comportamento de `/stories` nem cria recomendação opaca. A geração de vídeo é um fluxo separado do endpoint do feed.

## Identidade e regras gerais

- Base atual da API: `/api`; JSON camelCase; autenticação por cookie HttpOnly.
- Todas as rotas `/me/*` usam a identidade da sessão autenticada. Não recebem `memberId` no path, query ou body.
- Sem sessão válida, retornar `401` com o formato de erro já usado pela API: `{ "error": "..." }`.
- O cliente usa `id` como valor estável e `label` como apresentação. Labels não são IDs.
- O catálogo é centralizado no backend. A interface não deve manter uma lista independente dos IDs.
- Temas são temas editoriais de conteúdo; não inferir dados demográficos, opinião política ou outros atributos pessoais.

## Catálogo de temas

### `GET /topics` — público

Lista os temas reconhecidos pelo catálogo atual, na ordem definida pelo backend.

**Resposta `200`:**

```json
{
  "items": [
    { "id": "tecnologia", "label": "Tecnologia" },
    { "id": "ia", "label": "Inteligência artificial" },
    { "id": "ciencia", "label": "Ciência" },
    { "id": "espaco", "label": "Espaço" },
    { "id": "curiosidades", "label": "Curiosidades" },
    { "id": "brasil-e-mundo", "label": "Brasil e mundo" },
    { "id": "economia", "label": "Economia" },
    { "id": "esportes", "label": "Esportes" }
  ]
}
```

Esse resultado reflete o catálogo no momento da resposta; clientes não devem presumir que a lista seja fixa para sempre.

## Preferências do membro

### `GET /me/interests` — autenticado

Retorna todas as preferências do membro da sessão. Para uma conta nova ou ainda sem seleção, retorna lista vazia.

**Resposta `200`:**

```json
{ "topics": ["ia", "ciencia"] }
```

Os IDs são devolvidos em ordem canônica do catálogo, não na ordem enviada pelo cliente.

### `PUT /me/interests` — autenticado

Substitui o conjunto completo de temas. É idempotente: repetir a mesma seleção deixa o mesmo estado. Usar `[]` remove todas as preferências e volta o membro ao feed geral.

**Pedido:**

```json
{ "topics": ["ia", "ciencia"] }
```

**Resposta `200`:** mesmo formato de `GET /me/interests`, com o conjunto efetivamente persistido.

### Validação e normalização

- `topics` é obrigatório e deve ser um array JSON, inclusive quando vazio.
- Cada item deve ser uma string com ID existente em `GET /topics`.
- Remover espaços externos e normalizar IDs para minúsculas invariantes antes de validar.
- IDs repetidos depois da normalização são deduplicados.
- O conjunto não pode exceder o número de temas ativos retornados por `GET /topics`.
- `null`, strings vazias, objetos, IDs desconhecidos e array acima do limite retornam `400` e `{ "error": "..." }`; nenhuma alteração parcial é persistida.
- Uma seleção vazia é válida e significa limpar preferências; campo ausente ou nulo não significa limpar.

## Persistência implementada nesta branch

Tabela relacional `MemberInterests` (nome sujeito à convenção final do EF Core):

| Campo | Regra |
|---|---|
| `MemberId` | UUID, FK para `Members.Id`, `ON DELETE CASCADE` |
| `Topic` | ID canônico, texto limitado (máximo 60) |

- Chave primária composta `(MemberId, Topic)` impede duplicatas por conta.
- Índice por `Topic` pode apoiar consultas futuras do feed; avaliar contra volume real antes de adicioná-lo.
- `PUT` valida o conjunto inteiro antes de gravar e aplica remoções/inserções em uma transação, evitando estado parcial.
- Preferências são isoladas por `MemberId` derivado da sessão. Não aparecem em DTO público, publicação comunitária ou resposta de outro usuário.
- Apagar a conta remove suas preferências pela FK.
- A migração deve ser aditiva: contas atuais começam com zero temas e continuam podendo usar o feed público.

## Feed personalizado implementado nesta branch

Para não mudar a semântica pública de `GET /stories`, a implementação adiciona uma rota autenticada `GET /me/feed`.

### `GET /me/feed?page=1&pageSize=12&minSources=2` — autenticado

Retorna histórias do conjunto de interesses da sessão. Se não há temas salvos, retorna o feed geral. Se há temas salvos mas nenhuma história correspondente, retorna uma lista vazia; não inclui temas fora da seleção silenciosamente.

**Resposta `200` (resumo):**

```json
{
  "mode": "interests",
  "topics": ["ia", "ciencia"],
  "items": [{
    "id": "<story-id>",
    "title": "Manchete agrupada",
    "topic": "ia",
    "sourceCount": 2,
    "itemCount": 2,
    "firstPublishedAt": "2026-11-30T10:00:00Z",
    "lastPublishedAt": "2026-11-30T11:00:00Z",
    "sources": [{ "id": "<item-id>", "sourceId": "fonte-a", "sourceName": "Fonte A", "url": "https://example.invalid/noticia", "title": "Manchete original", "publishedAt": "2026-11-30T10:00:00Z" }],
    "video": { "status": "not_generated", "url": null, "durationSeconds": null, "transcript": null, "generatedAt": null }
  }],
  "page": 1,
  "pageSize": 12,
  "total": 1
}
```

- `page` deve estar entre 1 e 1.000.000; inválida retorna 400. `pageSize` é limitado a 1–24.
- `minSources` usa mínimo efetivo de 2 (e máximo 50), mantendo a regra de corroborar notícias antes de exibi-las no feed.
- `mode` é `interests` quando há temas selecionados; caso contrário, `general`. `topics` lista a seleção efetivamente usada.
- `video.status` pode ser `not_generated` quando ainda não existe metadado de vídeo, ou um estado persistido: `queued`, `processing`, `ready`, `failed`.
- `url` só é preenchida quando existe ativo registrado. `ready` exige URL não nula. `generatedAt`, `durationSeconds` e `transcript` são nulos enquanto não disponíveis.
- Esta rota lê metadados; não gera o vídeo na requisição. O Worker agendado gera o MP4 com HyperFrames e persiste seu estado, conteúdo e URL em `StoryVideoAssets`.

Comportamento da primeira versão:

1. Ler os temas da sessão no servidor.
2. Com temas selecionados, retornar histórias desses temas; sem seleção, retornar o feed geral.
3. Ordenar por `LastPublishedAt` decrescente e aplicar paginação limitada (mesmos limites do feed público).
4. Permitir exigir histórias corroboradas por duas ou mais fontes, usando a regra já disponível em `/stories`.
5. Se não houver resultados nos temas, retornar lista vazia e sugerir ajustar temas; não incluir itens fora da seleção silenciosamente.
6. Informar no resultado o modo do feed (`interests` ou `general`) e os temas usados, para a interface explicar por que o conteúdo apareceu.
7. A interface oferece player somente para `video.status=ready` com URL presente; nos outros estados mantém o cartão textual com a história e suas fontes.

## Ameaças, privacidade e limites

- Não aceitar `memberId`, papel ou identidade do usuário no corpo da requisição.
- Aplicar autorização no backend mesmo que a interface esconda controles.
- Não registrar cookies nem o corpo completo das preferências em logs.
- Aplicar o rate limit de API existente às novas rotas.
- Não criar consentimento implícito para publicidade, notificações ou compartilhamento de interesses.
- O catálogo atual contém apenas os sete temas listados. Novo assunto só fica selecionável quando o catálogo de ingestão/API o reconhecer.

## Estado de implementação

- `GET /topics`, `GET /me/interests`, `PUT /me/interests` e `GET /me/feed` foram adicionados à API nesta branch.
- A entidade e a migração aditiva `MemberInterests` foram geradas; membros existentes começam sem seleção.
- O feed usa histórias já agrupadas, aplica a seleção do usuário e inclui estado/metadados de vídeo por história; nenhum MP4 é gerado por essa rota.
- A entidade e migração `StoryVideoAssets` guardam estado, MP4 e metadados. `GET /api/videos/{storyId}` entrega o conteúdo MP4 pronto com suporte a Range.
- Os endpoints de interesses exigem autenticação; a identidade vem do cookie, não do request body.
- Build da solução após o worker e a API: passou com zero avisos e zero erros; 17 testes do gerador passaram. Testes de integração PostgreSQL ainda não foram executados nesta tarefa.
- O Worker `--gerar-videos` gera composição vertical de 16 segundos com manchetes e fontes, renderiza em Docker e grava MP4 de até 3 MiB no PostgreSQL existente. O workflow de ingestão executa até quatro histórias por lote; ativos expiram em 72 horas.
- Migrações aplicadas em PostgreSQL 17 descartável; suíte .NET: 261 aprovados, zero falhas/ignorados. Renderização smoke real em Docker foi armazenada como `ready`; a API serviu os bytes MP4 com HTTP 200. Isso valida o fluxo local, não o deploy nem os secrets do GitHub/Render.

## Fora deste contrato

Login social, verificação e recuperação de e-mail, coleta de dados pessoais adicionais, perfil público, notificações, ranking baseado em comportamento, geração de roteiro por IA, renderização HyperFrames, hospedagem de MP4 e pagamento.
