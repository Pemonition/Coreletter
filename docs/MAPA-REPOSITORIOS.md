# Mapa do projeto e dos repositórios — 15/12/2026

## Como avaliar a entrega

- [Entrega final: um único link para a banca](https://coreletter-apresentacao.shimmeringoriole.chatgpt.site/entrega).
- [Aplicação](https://coreletter.onrender.com/) e [saúde da API](https://coreletter.onrender.com/api/health).
- [Apresentação interativa](https://coreletter-apresentacao.shimmeringoriole.chatgpt.site/) e [apoio offline/vídeo](https://coreletter-apresentacao.shimmeringoriole.chatgpt.site/apoio).

## Componentes canônicos

| Parte | Repositório / localização | Responsabilidade e publicação |
| --- | --- | --- |
| Produto | [Pemonition/Coreletter](https://github.com/Pemonition/Coreletter) | API C#/.NET, Angular, PostgreSQL, Worker, vídeo, testes, contratos e decisões. A demonstração pública roda no Render. |
| Apresentação e entrega | [Pemonition/Coreletter-presentation-site](https://github.com/Pemonition/Coreletter-presentation-site) | HTML em `dist/`, guias, entrega final, apoio audiovisual e pacote offline. Publicação pelo Sites, identidade preservada em `.openai/hosting.json`. |
| Aprendizado histórico | [Pemonition/Coreletter-learning-archive](https://github.com/Pemonition/Coreletter-learning-archive) — **privado** | Documentos e composições editáveis, três edições de materiais audiovisuais, manifesto de 997 arquivos e mídia em release privada. Não é dependência do produto nem material obrigatório da banca. |
| Rascunho local recuperado | [archive/local-study-stash-20261126](https://github.com/Pemonition/Coreletter/tree/archive/local-study-stash-20261126) | Stash histórico preservado com evidências de aulas; arquivo contextual `docs/ARQUIVO-LOCAL-2026-11-26.md`. Não integrar automaticamente à main. |

```mermaid
flowchart TB
    E[Entrega final /entrega] --> P[Apresentação e guias · Sites]
    E --> A[Coreletter · Render]
    E --> D[Documentação técnica · GitHub]
    A --> C[Repositório Coreletter]
    P --> S[Repositório Coreletter-presentation-site]
    C -. referências históricas .-> H[Coreletter-learning-archive · privado]
    S -. fontes e materiais .-> H
```

## Navegação técnica do produto

- [README e execução local](../README.md), [arquitetura](ARQUITETURA.md), [API](../backend/API.md) e [decisões](decisoes/).
- [Pipeline](PIPELINE.md), [produção](PRODUCAO.md), [registro de entrega/limites](ENTREGA-2026-12-03.md) e [CI](https://github.com/Pemonition/Coreletter/actions).
- [Fontes de autoria HTML e guias](https://github.com/Pemonition/Coreletter/tree/docs/html-mindmap-presentation-20261203/docs/apresentacao-html): base histórica de geração, preservada no ramo original; não substituir o HTML final de `Coreletter-presentation-site/dist/` por um rebuild antigo.

## Por que existem tantas pastas locais

O inventário inicial encontrou **21 checkouts Git: 20 worktrees de Coreletter e um checkout do site**, compartilhando somente dois armazenamentos Git. As pastas de tarefas são branches do produto, não microsserviços nem implantações independentes. Apagar a pasta principal `.git` pode inutilizar os worktrees restantes.

Referência atual do produto consultada: `origin/main` em `d4a0bf1`. O checkout local chamado `Coreletter` ainda estava em `e0e46e4`, 143 commits atrás; ele não representava o estado atual do GitHub. O inventário não rebaseou nem integrou branches antigas.

### Checkouts encontrados antes desta preservação

| Pasta em `Dev/` | Branch / estado | Commit | Relação com a main consultada |
| --- | --- | --- | --- |
| `Coreletter` | `main` | [e0e46e4](https://github.com/Pemonition/Coreletter/commit/e0e46e47ee3ec49c80351ed7b675c7a8b568daf5) | Contido na main |
| `Coreletter-agent-admin-metrics` | `agent/admin-coverage-metrics` | [89beb84](https://github.com/Pemonition/Coreletter/commit/89beb845c65e0caf26bd4431452f0da14f406bf3) | Histórico separado; consultar ramo antes de integrar |
| `Coreletter-database-tls-20261203` | `fix/neon-certificate-verification-20261203` | [6e73738](https://github.com/Pemonition/Coreletter/commit/6e737388428ab602aecddf45259dc898c48bee6c) | Contido na main |
| `Coreletter-entrega-review-2026-11-30` | `codex/coreletter-demo-review-2026-11-30` | [4150679](https://github.com/Pemonition/Coreletter/commit/415067916fa8fd4571624213e66490018a3bbc11) | Contido na main |
| `Coreletter-estudo-perguntas` | `docs/tcc-estudo-perguntas-2026-11-30` | [38a6f81](https://github.com/Pemonition/Coreletter/commit/38a6f812256cdf3bf3e1fbb3b4197b0b0f76b424) | Histórico separado; consultar ramo antes de integrar |
| `Coreletter-frontend-integration` | `fix/audit-safe-sqlstate-20261203` | [d6364ef](https://github.com/Pemonition/Coreletter/commit/d6364efb0123bc7fa5682ba386f9b3440d5c7530) | Contido na main |
| `Coreletter-frontend-review` | `HEAD destacado` | [4719c41](https://github.com/Pemonition/Coreletter/commit/4719c4172f5df1f3bb1b830a0701de8e7993231e) | HEAD destacado; preservado no bundle de recuperação |
| `Coreletter-html-presentation-20261203` | `docs/html-mindmap-presentation-20261203` | [c222626](https://github.com/Pemonition/Coreletter/commit/c2226266fec4177862554609eddc8ad131b602f3) | Histórico separado; consultar ramo antes de integrar |
| `Coreletter-integracao-20261117` | `integracao/revisao-2026-11-17` | [9d1cef6](https://github.com/Pemonition/Coreletter/commit/9d1cef697318f9ee5fa54953c272352a52a23dbe) | Contido na main |
| `Coreletter-keyring-20261203` | `feat/data-protection-certificate-20261203` | [19b306a](https://github.com/Pemonition/Coreletter/commit/19b306a51bdaa6c8f60c29a0c44c5a4dba31d1ef) | Contido na main |
| `Coreletter-Pemonition` | `Pemonition` | [dd01b49](https://github.com/Pemonition/Coreletter/commit/dd01b4938937124a7a756b46b77c26c50a6f25a0) | Histórico separado; consultar ramo antes de integrar |
| `Coreletter-player-20261203` | `fix/player-favicon-20261203` | [01d3869](https://github.com/Pemonition/Coreletter/commit/01d38699f393f7b02263b8505295616161c9f18c) | Contido na main |
| `Coreletter-presentation-20261203` | `docs/presentation-release-sync-20261203` | [21deba7](https://github.com/Pemonition/Coreletter/commit/21deba756a931566f57126f331ed18bed6745ca8) | Contido na main |
| `Coreletter-presentation-site` | `main` | [68fe6bb](https://github.com/Pemonition/Coreletter-presentation-site/commit/68fe6bbf20a0af69ed8a9db53badc13491cf94b7) | Repositório separado; publicação e commits conferidos à parte |
| `Coreletter-pricing-20261203` | `fix/plus-pricing-20261203` | [5a9a67e](https://github.com/Pemonition/Coreletter/commit/5a9a67e6e79720bc885f182167ae0515351932bf) | Contido na main |
| `Coreletter-references-20261203` | `feat/plus-abnt-references-20261203` | [d54777f](https://github.com/Pemonition/Coreletter/commit/d54777f233c2cdc935bdc537ccf64a8946d83f5d) | Contido na main |
| `Coreletter-security-20261203` | `fix/account-security-audit-20261203` | [703f714](https://github.com/Pemonition/Coreletter/commit/703f7146d26544146ef7732f99e3d9f787f9574c) | Contido na main |
| `Coreletter-security-ops-20261203` | `ops/manual-runtime-login-template-20261203` | [93d45aa](https://github.com/Pemonition/Coreletter/commit/93d45aa03536e5e53574cc28c6a7dae58d4673c1) | Contido na main |
| `Coreletter-session-rotation-20261203` | `feat/controlled-session-key-rotation-20261203` | [4dae308](https://github.com/Pemonition/Coreletter/commit/4dae30837a87e27b5c1cd21a54fa466ad86d3086) | Contido na main |
| `Coreletter-video-budget-20261203` | `fix/video-size-budget-20261203` | [bcf73b5](https://github.com/Pemonition/Coreletter/commit/bcf73b5ca25130ad601f16370b26ca8575154856) | Contido na main |
| `Coreletter-video-feed-audit` | `feat/narrated-news-videos` | [b895483](https://github.com/Pemonition/Coreletter/commit/b895483f79176cc3da9b8afc8944cca170d75c24) | Contido na main |

Além dos checkouts:

| Pasta / material | Classificação | Preservação e tratamento |
| --- | --- | --- |
| `Boas Praticas .../coreletter` | Documentos, guias e três edições audiovisuais, sem Git próprio | Fontes no repositório privado de aprendizado; ZIP completo de 997 arquivos e manifesto SHA-256 na release `archive-20261215`. |
| `Coreletter-pricing-dependencies-incomplete-20261203` | Instalação incompleta de dependências JavaScript | Material de terceiros gerado pela instalação, não código único do projeto. Reinstalar a partir dos lockfiles; não publicar como repositório de produto. |
| `Coreletter-security-pg-20261203` | Diretório local PostgreSQL | Snapshot local privado em Downloads, não publicado em GitHub. Não equivale a dump lógico ou restauração testada. |
| `artifacts/` ignorados e estado HyperFrames | Evidências, resultados de builds, logs, mídia e bancos locais de teste | Preservação local separada. Tratar como potencialmente privado; não publicar logs, banco ou credenciais com o código. |

## O que estava em risco

1. Dois commits do site (`c95b6ac`, suporte offline/mídia, e `68fe6bb`, entrega final) existiam no checkout/publicação Sites, mas ainda não no remoto GitHub do site. Foram incluídos no ramo documental do site, sem sobrescrever a main.
2. O stash `57bd95e` e seu arquivo não rastreado de evidências foram preservados no ramo histórico indicado acima. O stash original continua intacto.
3. Foram encontradas **19 revisões Git sem branch visível**. Referências `refs/preservation/recovered/<SHA>` mantêm esses commits alcançáveis no bundle privado, sem misturá-los ao produto atual. Não são 19 funcionalidades novas aprovadas.
4. Todas as pontas das branches locais existentes do produto já eram alcançáveis por referências do remoto GitHub após fetch. Isso não significa que todos os ramos estejam integrados na main.

## Recuperação e limpeza futura

- [Roteiro de recuperação e critérios para limpeza](PRESERVACAO-LOCAL-2026-12-15.md).
- Nenhum arquivo, worktree, branch, volume ou banco foi removido por esta entrega.
- Os materiais privados e os arquivos de banco não devem ser anexados à entrega pública. A banca utiliza os dois repositórios públicos e a página de entrega.
- A documentação descreve preservação de código e materiais. Não reexecuta a bateria do produto, não certifica capacidade de carga e não altera a infraestrutura Render/Neon.
