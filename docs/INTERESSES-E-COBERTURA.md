# Interesses ampliáveis e cobertura dos vídeos

## Critérios antes da implementação

- Esportes disponível no catálogo, onboarding, filtros e persistência da própria conta, sem remover interesses existentes.
- Catálogo editorial único em JSON versionado compartilhado entre API e Worker; incluir tema não exige editar listas da interface. Identificadores estáveis, rótulos válidos e duplicatas rejeitadas.
- Coleta de esportes somente por RSS público de fontes identificadas e verificadas, mantendo a política de ingestão/SSRF. Não buscar URLs arbitrárias sugeridas por usuários.
- Vídeos mantêm duas fontes distintas, janela de 72h, cooldown de falha, claim/idempotência e limite do lote. Priorizar cobertura dos temas seguidos e menos recentemente atendidos, evitando gastar todo o lote em um único tema.
- A interface explica a coleta periódica e não promete vídeo imediato ou novidade inexistente. Tema sem história de duas fontes mostra ausência real de cobertura.
- Testes com PostgreSQL descartável cobrem persistência esportes, isolamento e seleção de vídeos. Testes não geram mídia ou consomem APIs pagas.

## Evolução seguinte

O código atual já contém membros/Free/Plus e estatísticas administrativas em Admin.cs. Validar esse fluxo e melhorar indicadores de cobertura, falhas e latência por tema em um incremento posterior. Avaliar benefícios pagos por custo e valor real, com autorização no servidor; não reduzir qualidade das fontes gratuitas nem tratar assinatura como prova de verdade. Novos temas passam por curadoria antes de coletar.

## Como adicionar outro tema

1. Abrir branch e incluir `{ "id": "cultura", "label": "Cultura" }` em `backend/RadarPlural.Ingestion/topics.json`. Não renomear IDs já usados por contas.
2. Associar pelo menos duas fontes editoriais independentes em `backend/RadarPlural.Worker/fontes.json`, com idioma, tipo e motivo. Verificar RSS real e política. O catálogo e as fontes passam por revisão da equipe.
3. Rodar testes: o teste do catálogo exige fonte em português para cada tema. A API publica o catálogo; os filtros Hoje/Histórias e o onboarding o consomem sem outra lista fixa. Ícone genérico existe para tema novo, podendo receber desenho próprio depois.
4. Fazer merge/deploy após revisão; deixar o Worker coletar, triar, agrupar e gerar vídeos. A agenda continua a cada três horas, com limite padrão de quatro por lote. Uma história precisa de duas fontes e pode ainda não ter vídeo.

Nesta entrega: `esportes`, ESPN Brasil Futebol e RTP Desporto. Ambos responderam HTTP 200 com XML RSS na verificação local de 02/12/2026. Gazeta Esportiva respondeu 403 e não foi incluída; o feed específico de esportes da Agência Brasil falhou. Não houve contorno de bloqueios. Fontes podem mudar ou ficar indisponíveis depois. A cobertura é mais forte no futebol e pode não atender toda modalidade brasileira.

Links: https://www.espn.com.br/rss/futebol.xml e https://www.rtp.pt/noticias/rss/desporto.

## Política do lote

Entre histórias elegíveis, priorizar temas seguidos por contas. Dar uma oportunidade por tema antes da segunda história do mesmo tema. Entre temas dessa rodada, priorizar quem nunca recebeu vídeo ou recebeu há mais tempo; depois demanda e notícia mais recente. Sem interesses cadastrados, preservar ordem global por novidade. O conteúdo é compartilhado, não uma renderização por usuário. Não cobrar comparação ou criar gasto ilimitado por mudança de interesse.

## Próximo incremento administrativo/premium

Primeiro validar o painel já presente: concessão/revogação de Plus e autorização consultada no servidor. Depois propor indicadores por tema (fontes acessíveis, notícias recentes, histórias com duas fontes, vídeos prontos/falhos, tempo de espera), uso de quota e custo estimado separado de receita real. Decisões de melhoria devem usar dados agregados e uma janela de tempo explícita.

Validação e proposta detalhada: `docs/ADMIN-METRICAS-E-PREMIUM.md`.

Possíveis benefícios premium a validar: boletim personalizado com horário configurável, resumos mais profundos com referências e alertas específicos, sob quota e teto de custo. São propostas, não recursos desta PR. Esportes continua disponível no Free; qualidade e referências não são garantias exclusivas de um plano pago. Pagamento real continua fora desta entrega.

## Evidências locais de 02/12/2026

- TDD: o teste de aceitação de Esportes falhou antes da ampliação. Os testes de prioridade/revezamento também identificaram a ordenação antiga; duas fixtures de ativos foram corrigidas para cumprir as constraints do banco antes da validação final.
- 286 testes .NET aprovados, zero ignorados, usando PostgreSQL 17 descartável. Inclui cadastro/interesses/isolamento, catálogo, seleção de lote, autorização e estatísticas administrativas existentes.
- 9 testes Node e build Angular de desenvolvimento aprovados; build do Worker sem avisos/erros.
- Coletor real `--dry-run --fonte espn-br-esportes`: 38 entradas, zero falhas. `--dry-run --fonte rtp-desporto`: 50 entradas, zero falhas. Contagens são da execução, não promessa de disponibilidade futura.
- Navegador Edge headless com API fictícia: filtros consomem categoria extra sem lista fixa; salvar, recarregar, editar e limpar Esportes; reflow em 390px e Free preservado. Nenhum dado ou MP4 de produção foi usado.
- Não validado: implantação, execução do Worker em produção, novo MP4 esportivo e teste em aparelho físico.

### Reproduzir interface sem produção

Após compilar frontend, executar `node scripts/Test-Interests.mjs`. Requer Playwright disponível no ambiente de testes e Edge instalado. `PLAYWRIGHT_MODULE_PATH` pode apontar para o `index.mjs` da instalação de testes existente; `INTERESTS_QA_OUTPUT` escolhe o diretório de capturas. Sem configuração, capturas ficam em `artifacts/interests-qa`, ignorado pelo Git. O teste bloqueia requisições externas e fecha o servidor fictício ao finalizar.

Build Angular de produção aprovado; teste de navegador repetido sobre o bundle de produção e aprovado.

![Interesse Esportes em tela móvel com API fictícia](qa/interests-20261202/sports-interests-mobile.png)
