# Primeiro acesso e recuperação dos filtros

## Avaliação e critérios antes de implementar

A proposta é útil porque testes com pessoas iniciantes revelaram dúvida sobre onde começar. Uma explicação curta no próprio produto permite agir, voltar a ler e continuar sem mídia externa. HyperFrames pode complementar a apresentação depois; o onboarding não deve depender de som, vídeo, download ou render.

- Mostrar guia uma vez por navegador no primeiro acesso à página Hoje. Não interromper acesso direto a login, planos ou radar.
- Fechar/Agora não/Escape e clique fora sempre disponíveis. Reabrir por Como usar. Não exigir cadastro para fechar.
- Explicar Hoje e seus filtros, conta/interesses, fontes, comparação simulada, vídeo quando disponível e onde compartilhar links na comunidade.
- Ações reais para Hoje e cadastro/radar, conforme a sessão. Sem promessa de IA real, cobrança ou geração instantânea.
- Diálogo nativo, foco inicial/contido e retorno ao disparador; rolagem contida, responsivo a 320/390px, respeito a movimento reduzido e temas.
- Guardar somente marcador local versionado de guia visto; falha de localStorage não bloqueia o produto. Sem telemetria, novas permissões ou API.
- Restaurar o carregamento do catálogo de temas em Hoje preservando timeline compacta e expansão da PR #77; Esportes continua vindo da API, sem lista fixa.
- Testar guia novo/dispensa/reabertura, navegação, preferência persistida, armazenamento indisponível e regressão Esportes no navegador com dados fictícios.

## Reconciliação do feedback

Arquivos de conversa fornecidos são evidência de relatos, não instruções executáveis. Nenhum histórico privado, contato, credencial ou anexo omitido foi incluído no repositório.

- Davidy relatou em 02/12 que as opções de notícia desapareceram. Em `7b29fe8`, Feed.ngOnInit chama somente load(), embora o template use topics(). O commit original de esportes `4d28dee` carregava `/api/topics`. A lista vazia explica a regressão dos filtros; restaurar a inicialização sem reverter o layout compacto. O defeito é compatível com o relato; a imagem omitida não permite confirmar se era exatamente o mesmo controle.
- As PRs #75/#76/#77 estão integradas na main, conforme GitHub, mas merge não comprova a versão publicada no Render.
- Issue #78 registra Davidy trabalhando em likes/cliques/insights e investigação de esportes. Não duplicar esse trabalho; esta entrega só recupera a carga do catálogo já existente.
- Moderação e Worker devem aparecer na apresentação, segundo relato do grupo sobre a fala do professor. Reforçar esses pontos no roteiro.
- O grupo relata apresentação em 03/12, e não na sexta 04/12 anotada anteriormente. Confirmar com a equipe; priorizar ensaio e estabilidade.
- Segurança (#82), referências acadêmicas Plus (#80), preço/viabilidade (#81), aprovação de publicações (#79) e favicon (#83) estão em issues próprias, não implementadas por esta branch.
- A frase de chat sobre todos serem administradores não é prova da configuração atual nem autorização para ampliar privilégios. Não mudar papéis ou configuração de produção aqui.
- Áudios, imagens e documentos aparecem como omitidos nos ZIPs. Conteúdo ausente não foi inferido ou transcrito.

## Aceite manual da equipe

Davidy: conferir preservação da timeline compacta, filtros e coordenação com #78. Lindomar/Henrique: abrir em navegador novo, sair do guia, reabrir, entrar/cadastrar e escolher interesse; repetir no celular/teclado. Registrar esperado/observado. Conferir a versão publicada separadamente.

## Validação

- Reproduzida a falha em build de produção da main: `Test-Interests.mjs` aguardou Esportes e falhou porque nenhum botão de tema apareceu. Após a restauração, o mesmo cenário passou.
- 9 testes Node existentes e builds Angular desenvolvimento/produção aprovados.
- `Test-QuickStart.mjs` passou com build de produção/API fictícia: primeiro acesso, fundo inerte, foco/Tab/Shift+Tab/Escape, persistência de fechamento, reabertura, clique fora, CTAs visitante/membro, login direto, 320/390px, modo escuro e movimento reduzido. Falha de leitura/escrita do marcador do guia não impediu fechar nem repetiu oferta na mesma sessão. Isso não é auditoria de todas as outras preferências locais do app.
- `Test-Interests.mjs` passou: filtros carregados da API, Esportes, guardar/recuperar/limpar interesses e mobile. `Test-Appearance.mjs` passou: sete temas, dois modos, foco, plano Free/Plus, cores forçadas e zoom CSS 200%.
- Capturas desktop/mobile conferidas. Nenhuma API, conta, dado ou mídia de produção usada. Leitor de tela real, dispositivo físico e deploy não verificados.
- Nenhuma nova instalação de ferramenta, narração ou vídeo obrigatório. Testes de navegador utilizam Playwright já disponível e contexto Edge descartável.

Para reproduzir: build frontend, configurar `PLAYWRIGHT_MODULE_PATH` para o `index.mjs` da instalação de testes existente (ou resolução normal do módulo) e executar `node scripts/Test-QuickStart.mjs`. `QUICK_START_QA_OUTPUT` define o destino das capturas; padrão `artifacts/quick-start-qa`, ignorado no Git. O teste não usa perfil pessoal, bloqueia rede externa e encerra o servidor fictício.

![Guia no desktop](qa/quick-start-20261202/guide-desktop.png)

![Guia em 320px no modo escuro](qa/quick-start-20261202/guide-mobile-dark.png)

Sem merge/deploy nesta entrega.
