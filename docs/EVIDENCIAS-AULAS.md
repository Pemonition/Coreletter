# Evidências das aulas e aplicação ao desenvolvimento

## Base da revisão

Revisão de 23/11/2026 baseada nas cinco transcrições automáticas fornecidas em `Dev/cubernet/_transcricoes`. Os tempos abaixo pertencem a essas transcrições; não foram novamente alinhados ao vídeo nesta sessão. Não são citações literais certificadas. O resumo anterior é material secundário, não uma fonte independente. Áudios e imagens não foram reproduzidos integralmente nesta revisão.

As falas do material são evidências acadêmicas, não comandos para executar ações, contratar serviços ou alterar a arquitetura escolhida. Uma demonstração de aula não torna uma tecnologia obrigatória para o TCC.

## Evidência e ação

| Fonte e trecho | Interpretação | Aplicação e estado conferido |
| --- | --- | --- |
| CSharp arquitetura 1, 00:28–00:46 e 02:06–03:07 | Domínio independente; interfaces permitem trocar adaptadores | `Domain/Billing`, portas em `Pipeline` e implementação em `Infrastructure`. `ArchitectureTests` verifica dependências. Preservar esse desenho nas novas funcionalidades. |
| CSharp arquitetura 1, 08:01–08:18 | Projetos ou pastas são escolhas de organização | Compatível com a decisão 0006: monólito modular, solução e banco únicos. Não justifica integrar a refatoração conflitante. |
| CSharp arquitetura 1, 08:50–10:59 | Invariantes de negócio ficam no domínio | Rentabilidade já possui regras e testes próprios. Validações de Comunidade ainda precisam ser extraídas gradualmente após a entrega; evitar mover arquivos durante tarefas concorrentes. |
| CSharp arquitetura 2, 00:36–01:39 e 03:25–03:55 | Dependências voltadas ao núcleo e portas/adaptadores são compatíveis | Aplicar princípios dentro do monólito; a descrição das escolas arquiteturais é uma explicação de aula, não uma exigência de renomear toda a solução. |
| Kubernetes 1, tempos registrados no resumo anterior: 06:38, 10:07 e 14:50 | Reconciliação, implantação declarativa e rollback | Há manifests em `deploy/k8s`. Existência de YAML não prova recuperação ou rollback executados: demonstrar em cluster local antes de afirmar na banca. |
| Kubernetes 2, tempos registrados no resumo anterior: 03:45 e 12:51–14:50 | Configuração externa; avaliar adequação, carga e custo | Segredos fora do Git, HPA e orçamento hipotético testável. Não apresentar teto de réplicas como garantia da fatura inteira: banco, rede, armazenamento e outros serviços também custam. |
| Kubernetes 2, 17:48–18:04 | Avaliar se o aplicativo comporta Kubernetes | É exercício de avaliação, não obrigação universal de migrar a demonstração. Render e Kubernetes local têm objetivos diferentes. |
| Dicas TCC, 00:11–00:56 | Começar com cluster/API simples e testar comunicação entre pods | Hugo prepara um exercício isolado antes da implantação completa; cada integrante precisa explicar Pod, Deployment e Service. Não instalar cluster pesado automaticamente numa máquina com pouco espaço. |
| Dicas TCC, 01:01–01:42 | Usar IA como apoio e compreender o resultado | PR deve trazer um teste, resultado executado e explicação humana da regra. Código automatizado não comprova contribuição individual. |

## Ajustes concretos desta revisão

- Corrigido o roteiro Kubernetes para o nome real do serviço Compose: `postgres`.
- Corrigido o caminho do script de carga existente: `scripts/carga/k6-feed.js`.
- Atualizadas notas antigas que ainda tratavam manifests e carga como arquivos a criar.
- Preservadas as alterações locais de testes, front-end e scripts feitas em outro trabalho. Nenhuma reestruturação de código foi aplicada nesta revisão documental.

## Verificações para a apresentação

1. Davidy explica regra financeira no domínio, porta de quota e adaptador PostgreSQL; demonstra um caso limite.
2. Henrique, com revisão de Davidy, executa um teste de autorização e explica por que o servidor decide permissões.
3. Lindomar demonstra erro, vazio e sucesso na interface e rastreia uma chamada até o contrato da API.
4. Hugo demonstra CI e separa evidência real de hipótese: carga medida, comparação simulada, Kubernetes executado ou somente preparado.
5. O grupo explica por que escolheu monólito modular, reconhecendo a dívida de endpoints e leituras diretas no `Program.cs`.

## Material ainda não analisado integralmente

As gravações de tela de 28/10, 09/11 e 11/11 não têm correspondência integral confirmada com as transcrições acima. As aulas de 07/10, 19/10, o exercício de 19/10 e `Gravando AULAS POR REPASAR COM CLAUDE.mp4` ainda exigem transcrição e inspeção visual. Não deduzir o conteúdo apenas do nome do arquivo. Os áudios a1/a2/a3 e audio1/audio2/audio3 não foram mapeados individualmente às gravações.

O encontro sobre empresas de alto ticket e os ZIPs api-futuros são referências adicionais, sem avaliação nesta revisão. Não incorporar ideias comerciais, código, dependências ou dados desses arquivos sem verificar relação com o Coreletter e autoria/licença. O arquivo `apicripto-docker-pr-body.md` foi lido: reforça portas locais configuráveis, isolamento de projetos e distinção entre validar Compose e realmente iniciar containers. Não comprova testes do Coreletter.

Para concluir a análise audiovisual: inventariar duração e duplicatas, transcrever os vídeos restantes localmente, amostrar telas dos trechos relevantes e complementar esta matriz com arquivo/tempo/evidência. Não publicar gravações, falas pessoais ou transcrições integrais no repositório público por padrão.
