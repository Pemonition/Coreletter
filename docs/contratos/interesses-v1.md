# Contrato de interesses v1 (proposta)

**Estado:** proposta de contrato; ainda não implementado nem aprovado pelo responsável da API.

**Data:** 2026-11-30

**Fonte do catálogo:** `RadarPlural.Ingestion.SourceCatalog.Areas`.

## Objetivo

Permitir que cada membro autenticado escolha assuntos para personalizar sua experiência. A preferência pertence à conta autenticada, pode ser lida, substituída ou apagada pelo próprio membro e nunca é aceita com base em um ID de usuário enviado pelo cliente.

Esta proposta define o contrato HTTP e o modelo persistido. Ela não altera o comportamento atual de `/stories`, não cria recomendação opaca e não declara que geração ou publicação de vídeo já existe.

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
    { "id": "economia", "label": "Economia" }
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

## Persistência proposta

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

## Consumo pelo feed personalizado (fase seguinte)

Para não mudar a semântica pública de `GET /stories`, a implementação deve adicionar uma rota autenticada `GET /me/feed` ou documentar um contrato equivalente antes de codificar.

Comportamento esperado da primeira versão:

1. Ler os temas da sessão no servidor.
2. Com temas selecionados, retornar histórias desses temas; sem seleção, retornar o feed geral.
3. Ordenar por `LastPublishedAt` decrescente e aplicar paginação limitada (mesmos limites do feed público).
4. Permitir exigir histórias corroboradas por duas ou mais fontes, usando a regra já disponível em `/stories`.
5. Se não houver resultados nos temas, retornar lista vazia e sugerir ajustar temas; não incluir itens fora da seleção silenciosamente.
6. Informar no resultado o modo do feed (`interests` ou `general`) e os temas usados, para a interface explicar por que o conteúdo apareceu.
7. Vídeo, legenda, status de renderização e armazenamento de MP4 precisam de contrato próprio; não simular URL de vídeo nem marcar texto como vídeo.

## Ameaças, privacidade e limites

- Não aceitar `memberId`, papel ou identidade do usuário no corpo da requisição.
- Aplicar autorização no backend mesmo que a interface esconda controles.
- Não registrar cookies nem o corpo completo das preferências em logs.
- Aplicar o rate limit de API existente às novas rotas.
- Não criar consentimento implícito para publicidade, notificações ou compartilhamento de interesses.
- O catálogo atual contém apenas os sete temas listados. Novo assunto só fica selecionável quando o catálogo de ingestão/API o reconhecer.

## Critérios de aceitação da implementação futura

- [ ] `GET /topics` devolve IDs e labels do catálogo único.
- [ ] Conta sem preferências recebe `200` e `topics: []`.
- [ ] `PUT` cria, substitui, deduplica e limpa a seleção; repetir o mesmo pedido não duplica dados.
- [ ] Campo inválido ou tema desconhecido não altera o conjunto persistido.
- [ ] Duas contas não leem nem alteram os interesses uma da outra.
- [ ] Chamada sem autenticação recebe `401`.
- [ ] Migração funciona em banco novo e em banco com membros existentes.
- [ ] Teste de integração usa PostgreSQL para comprovar persistência e isolamento; teste em provedor em memória sozinho não prova o contrato real da base.
- [ ] Frontend obtém opções de `/topics`, mostra seleção vazia/erro/sucesso e permite editar ou limpar temas.
- [ ] `/me/feed` segue os temas da sessão, com fallback geral somente quando o conjunto está vazio.

## Fora deste contrato

Login social, verificação e recuperação de e-mail, coleta de dados pessoais adicionais, perfil público, notificações, ranking baseado em comportamento, geração de roteiro por IA, renderização HyperFrames, hospedagem de MP4 e pagamento.
