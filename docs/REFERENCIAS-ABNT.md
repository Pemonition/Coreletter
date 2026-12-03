# Referências ABNT para notícias — issue #80

## Critérios do incremento

Definidos pelos testes antes da implementação: somente membro com plano Plus atual no banco gera referência, inclusive após alteração do plano na mesma sessão; manchete/veículo/link devem vir da notícia armazenada e aprovada; ausência de publicação não pode virar data de coleta. Copiar precisa indicar sucesso somente depois da confirmação do clipboard, oferecendo cópia manual quando indisponível.

## Escopo normativo verificado em 2026-12-03

O pedido usa “ABNT2”; a implementação identifica explicitamente **ABNT NBR 6023:2025**, para referências, distinguindo-a das citações no corpo do texto. Conferidos na [norma primária disponibilizada pela UFF](https://mccicm.uff.br/wp-content/uploads/sites/79/2026/03/ABNT_NBR_6023_2025-Informacao-e-documentacao-%E2%80%94-Referencias-%E2%80%94-Elaboracao.pdf): elementos de notícia online (7.7.7–7.7.8), URL e acesso (6.6), entrada pelo título quando autoria desconhecida (8.1.4), iniciais do título com artigo (8.2.1) e abreviaturas de meses (Anexo A). Não foi reproduzida a norma no repositório.

O RSS não fornece assinatura/local/edição completos no modelo atual. O veículo identifica a publicação, sem ser promovido a autor. A entrada é pelo título, com aviso para revisar a assinatura original. Local não identificado usa `[S. l.]`; publicação ausente mantém marcador explícito não normativo para completar, sem estimativa inventada. Todo resultado é rascunho para revisão acadêmica, sem garantia automática de conformidade integral. O leitor confirma a própria data de acesso; gerar não comprova consulta à fonte. A data de publicação usa o calendário UTC armazenado pelo pipeline, que deve ser conferido na fonte.

## Fluxo e autorização

- Hoje: botão ao lado das ações da notícia e dentro de cada fonte de história. Meu radar: fontes originais dentro do card de vídeo. Histórias e Guardadas também incluem o controle.
- Plus abre o painel, confirma a data de acesso e gera. Texto selecionável, avisos de metadados e botão Copiar. Não há scraping, IA, cobrança nem consumo da quota de comparações.
- Visitante/Free vê o indicador Plus com link para Planos. O backend reconsulta o membro/plano em cada requisição; o cliente não pode fornecer manchete ou plano para liberar a operação. Rebaixamento invalida novos pedidos mesmo com cookie existente.
- `no-store` impede cache HTTP da resposta premium. O frontend descarta resultado pendente se notícia, data ou sessão/plano mudarem; a próxima requisição é novamente autorizada. Nenhuma funcionalidade consegue revogar texto já copiado pelo leitor.
- Clipboard é tentativa explícita após geração; sucesso/falha tem feedback `aria-live`. A opção manual fica no textarea readonly quando permissões/contexto bloqueiam a cópia automática.

Contrato: `backend/API.md`; endpoint/formatador em `backend/RadarPlural.Api/NewsReference.cs`; componente standalone em `frontend/src/app/abnt-reference.ts`. Sem migração de banco.

## Validação local

- RED: cinco casos do formatador falharam com stub; cenário HTTP de autorização também inicialmente falhou. GREEN: **304 testes .NET passaram, zero falhas/ignorados**, SDK 10.0.302 e PostgreSQL 17 isolado, partindo de `cb9e3ef` (antes de integrar outros incrementos paralelos).
- **21 testes Node passaram**; builds Angular development e production passaram. Dependências existentes reutilizadas por junction local; uma instalação npm inicialmente muito lenta foi interrompida. Nenhuma alteração de lockfile.
- Testes HTTP cobrem visitante, Free com `planId=plus` forjado, Plus, rebaixamento na mesma sessão, datas inválidas, notícia descartada/inexistente, headers de cache e metadados ausentes. Testes de formatação cobrem título com artigo, meses e ausência da data de publicação.
- `scripts/Test-AbntReferences.mjs` passou em Edge headless com servidor de fixture e browser isolados: geração Plus/data confirmada, cópia no clipboard real do browser, rebaixamento/CTA Free, 320px escuro sem overflow, clipboard negado com cópia manual, fonte no radar personalizado e visitante sem gerador. Zero exceções de browser na execução final. Screenshots em `artifacts/abnt-reference-qa/` (ignorados pelo Git), inspecionada a captura móvel. A primeira execução teve timeout ao abrir fontes do radar sob carga; a repetição com diagnóstico passou, sem mudança de código do produto. O teste de navegador é complementar ao teste de autorização em API/PostgreSQL real.

Não houve deployment, mudança de conta/plano real ou inspeção de segredos. Conferência final da norma e da fonte original continua necessária para o trabalho acadêmico.
