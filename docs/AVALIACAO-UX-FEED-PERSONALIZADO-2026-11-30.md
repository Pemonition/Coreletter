# Avaliação de UX e arquitetura: feed personalizado em vídeo

**Data:** 2026-11-30

**Base inspecionada:** `main` em `51b2be1`
**Escopo:** fluxo de descoberta desejado por Hugo: cadastro → seleção de interesses → feed pessoal de vídeos curtos sobre notícias atuais, com fontes visíveis e controles humanos.

Esta avaliação é uma fotografia da base antes da implementação dos endpoints de interesses nesta branch. Consulte `docs/HANDOFF.md` para o estado mais recente.

## Resumo executivo

O Coreletter atual é uma demonstração funcional de comunidade e radar de notícias. Não é ainda a experiência descrita para o produto: não há preferências de interesse salvas por conta, onboarding de perfil, feed individual, player de notícias em vídeo ou pipeline ativo que gere e publique um vídeo por história.

O Render estava saudável na verificação somente de leitura: página inicial `200`, `/api/health/ready` `ready` e `GET /api/stories?minSources=2` retornou `103` histórias. Isso comprova disponibilidade da página, API e banco para essa consulta; não comprova feed personalizado nem geração de vídeos.

## O que existe hoje

| Área | Evidência no código | Estado observado |
|---|---|---|
| Cadastro e login | `POST /auth/register`, `POST /auth/login`, cookie HttpOnly; registro recebe nome, e-mail e senha | Cadastro básico e login automático. Não há onboarding de interesses nem perfil editável. |
| Conta persistida | Entidade `Member` | Guarda ID, e-mail, nome, hash de senha, plano e papel administrativo. Não guarda temas de interesse. |
| Feed inicial | `view = "stories"`; `GET /stories` usa `minSources=2` e paginação | A página inicial mostra histórias corroboradas em cartões textuais, iguais para todos. |
| Filtro de tema | Lista local de sete temas e parâmetro singular `topic` | A pessoa escolhe manualmente um tema por vez; a escolha não é salva na conta. |
| Notícias | Worker coleta RSS/Atom de fontes aprovadas; `/news` e `/stories` expõem resultados | Há notícias atuais e agrupamento de histórias; o Worker documenta execução periódica a cada três horas. |
| Vídeo | Composições HyperFrames para apresentação, proposta e tour | Os vídeos existentes são materiais separados do feed e renderizados localmente. |
| Pipeline | Estados incluem auditoria, roteiro e vídeo; Worker só registra adaptador para auditoria simulada | As etapas de roteiro e renderização não estão implementadas/configuradas. Não há vídeo de notícia publicado pelo produto. |

## Avaliação de UX/UI

### Pontos fortes

- A marca, paleta e cartões têm um estilo visual coerente e leve; a hierarquia da página distingue navegação, introdução, filtro e conteúdo.
- O feed de histórias mostra número de fontes e links originais, apoiando comparação em vez de apresentar uma manchete isolada como verdade definitiva.
- Há estados de carregamento, erro, lista vazia, paginação e foco visível em parte da navegação.
- A navegação se adapta em larguras menores; a sidebar vira uma fileira de abas que quebra linha.
- O cadastro informa o mínimo de senha e avisa para não usar senha pessoal na demonstração.

### Lacunas em relação à experiência desejada

1. **A promessa não corresponde ao primeiro uso.** A chamada principal fala de notícias, podcasts e músicas compartilhados pela comunidade; o usuário espera vídeos relevantes ao seu próprio perfil.
2. **Não há ciclo de personalização.** Criar conta não pergunta o que a pessoa quer acompanhar. O filtro é manual e se perde ao sair.
3. **O formato principal não é vídeo.** O cartão mostra título, fontes e ação de comparação; não há miniatura, player, legenda ou roteiro de vídeo.
4. **A descoberta não explica por que algo apareceu.** Não existe indicação de tema de perfil, recência, cobertura de fontes ou controle rápido para reduzir um tema.
5. **A experiência de conta é curta demais para ser um perfil.** Não há tela de perfil, edição de interesses, escolha de idioma, preferência de duração ou opção de redefinir recomendações.
6. **Acessibilidade do modal merece revisão.** O diálogo tem `role="dialog"` e `aria-modal`, mas o código inspecionado não mostra gestão de foco, fechamento por Escape ou retorno do foco ao botão que abriu o modal. Isso deve ser verificado com teclado e leitor de tela.
7. **A experiência mobile precisa de validação visual atual.** CSS prevê reflow abaixo de 650 px, mas esta rodada foi inspeção de código; não foi feita uma captura visual em navegador.

## Avaliação de backend e conteúdo

- `/stories` aceita um único `topic`; não recebe lista de interesses, não aplica identidade do usuário e não tem um endpoint de feed “para mim”.
- `/auth/me` retorna apenas os campos básicos da conta; não há contrato de preferências nem tabela/relacionamento de interesses na entidade `Member`.
- O conteúdo de `/stories` pode alimentar um resumo em vídeo, mas o payload atual não contém vídeo, URL de ativo, estado de renderização ou legenda.
- O pipeline declara estados de roteiro e vídeo, mas o Worker termina com erro de “adaptador ainda sem configuração” para etapas sem handler. A auditoria atual usa implementação simulada.
- HyperFrames anima HTML determinístico em MP4. Por si só não é uma IA que cria vídeo generativo; a produção automática depende de roteiro confiável, renderizador integrado, armazenamento/URL do MP4 e atualização do contrato da API.
- A política de ingestão é uma vantagem de confiança: fontes RSS/Atom aprovadas, em vez de buscar qualquer URL arbitrária. A experiência futura deve manter essa fronteira.

## Direção de produto recomendada: engajamento saudável

O objetivo deve ser ajudar a pessoa a entender notícias que escolheu acompanhar, não maximizar tempo de tela. Recomenda-se:

- Perguntar no onboarding por alguns temas de interesse, permitir pular e explicar como serão usados.
- Exibir controles simples e sempre disponíveis: editar interesses, pausar personalização, ocultar tema e voltar ao feed geral.
- Mostrar por que cada vídeo aparece, quando a notícia foi atualizada e quais fontes sustentam o resumo.
- Abrir o vídeo sob ação da pessoa; evitar autoplay com som, rolagem infinita e notificações de pressão.
- Oferecer legenda/transcrição, duração, links originais e rótulo explícito para conteúdo resumido ou gerado por template.
- Marcar divergência e evidência insuficiente; não converter inferências do roteiro em afirmações factuais.
- Limitar a primeira sessão a uma seleção curta e editável, sem pedir dados sensíveis ou inferir atributos pessoais.

## Plano de entrega em fatias revisáveis

### 1. Contrato e preferências

Definir com o responsável de backend uma lista canônica de temas e um contrato para salvar, ler, substituir e apagar os interesses do usuário autenticado. Persistir preferências separadamente de dados sensíveis, com migração e testes de isolamento por conta. Não aceitar `memberId` arbitrário do corpo: a API deve derivar o usuário da sessão.

### 2. Onboarding e perfil

Após o cadastro, apresentar seleção visual de temas com busca, estado selecionado claro, opção “Agora não” e retorno à edição no perfil. Reutilizar a mesma lista canônica da API para impedir divergências entre UI e backend.

### 3. Feed pessoal baseado em regras transparentes

Criar uma primeira versão determinística: histórias recentes dos temas escolhidos, priorizando corroboradas por duas ou mais fontes; se o perfil estiver vazio, mostrar feed geral. Exibir “por que estou vendo isto” e controles de ajuste. Não introduzir ranking opaco ou comportamento de retenção.

### 4. Vídeo HyperFrames por história

Criar roteiro curto a partir de campos estruturados e fontes citadas; escapar conteúdo externo e validar o roteiro antes de renderizar. Integrar o handler de vídeo, guardar ativo em armazenamento com URL estável, estado de processamento, duração e transcrição. O feed só oferece player quando o ativo estiver pronto; antes disso, mantém o cartão textual.

### 5. Player, qualidade e rollout

Adicionar player acessível com controles nativos, poster, legenda/transcrição e links para as fontes. Verificar telefone e desktop, teclado, estados sem dados, falha de geração e recência. Só então integrar com a revisão exigida pelo repositório e confirmar o deploy em Render.

## Próxima tarefa sugerida para a equipe

Começar pela fatia 1, em PR própria: contrato de temas/interesses e migração do banco, após alinhamento com o responsável pela API. Em paralelo, Davidy pode revisar o fluxo de onboarding e o cartão de vídeo como protótipo visual, sem fingir que esses dados já são persistidos. O feed e o renderizador entram em PRs menores depois que o contrato estiver definido.

## Limites desta avaliação

- Feita por leitura da `main` e consulta somente de leitura ao Render em 2026-11-30.
- Não houve alteração de API, deploy, login, teste automatizado, teste visual em browser ou renderização de MP4 nesta avaliação.
- O estado “Render saudável” é uma fotografia desta consulta; não garante disponibilidade futura.
