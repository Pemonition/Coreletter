# Painel administrativo

Tela `/admin` (link "Painel admin" no menu, visível só para administradores). Sem cobrança real: o plano Plus é atribuído aqui pelo administrador para testar e demonstrar.

## Como ter administradores

A variável `BootstrapAdminEmail` aceita **um ou vários e-mails**, separados por vírgula, ponto e vírgula ou espaço. A cada inicialização da API, as contas **já cadastradas** com esses e-mails viram administradoras e recebem o plano Plus. O log diz quantas foram promovidas e quantos e-mails ainda não têm conta, sem citar os e-mails.

No Render (o banco está no Neon; a API continua no Render):

1. Cada pessoa cadastra a própria conta pela tela do produto (senha com 10+ caracteres).
2. Render → serviço `coreletter` → **Environment** → `BootstrapAdminEmail` = `pessoa1@exemplo.com, pessoa2@exemplo.com`.
3. **Save Changes** (o Render reinicia o serviço). Em **Logs**, procure `BootstrapAdminEmail: N de M conta(s) promovida(s)`.
4. Quem estava logado sai e entra de novo para o cookie ganhar o papel de administrador.

Não é preciso editar o banco no Neon. Depois que existe um administrador, os outros podem ser promovidos pela própria tela (aba **Membros**, coluna Administrador), sem reiniciar nada.

Localmente: o mesmo valor no `.env` (Docker Compose) ou em `$env:BootstrapAdminEmail` antes de `scripts/Start-Api.ps1`.

Cuidado: não deixe a variável com e-mails de contas que não deveriam ser administradoras. Ela promove de novo a cada reinício, mesmo que alguém tenha removido o acesso pela tela; para remover de vez, tire o e-mail da variável também.

## Visão geral (dashboards)

Período ajustável (7, 30 ou 90 dias; dias no horário de Brasília). Só números agregados, sem dados pessoais:

- **Indicadores:** membros (novos em 7 dias, administradores), assinantes Plus e porcentagem, receita mensal hipotética (assinantes × preço), margem estimada, ponto de equilíbrio, comparações do mês contra a quota total, notícias coletadas e descartadas, histórias com 2+ fontes, vídeos prontos, membros que concluíram o onboarding de interesses, denúncias abertas.
- **Gráficos:** novos cadastros por dia, comparações geradas por dia, coleta por dia (aprovadas × descartadas na triagem).
- **Comparativos:** interesses dos membros × notícias aprovadas por tema (mostra onde falta conteúdo para o que as pessoas querem), fontes que mais publicaram, uso da quota por plano.

Custos e receita usam as hipóteses de `docs/RENTABILIDADE.md`; são estimativas, não faturamento.

Contas criadas antes da migração `MembroCriadoEm` não têm data de cadastro: aparecem na lista com "—" e ficam fora do gráfico de cadastros (o painel informa quantas são).

## Membros

- Busca por nome ou e-mail; filtros por plano e por acesso.
- **Plano:** trocar entre Grátis e Plus (pagante) vale na hora: quota de comparações e temas visuais do Plus.
- **Administrador:** marcar/desmarcar pede confirmação. Remover vale na hora (o servidor confere o banco a cada pedido administrativo). Ninguém remove o próprio acesso, para o painel não ficar sem administrador por engano.
- **Exportar CSV:** baixa todos os membros do filtro atual (nome, e-mail, plano, acesso, cadastro, uso, quota, interesses). Contém e-mails: guarde só onde a equipe autorizar (LGPD) e não suba no Git.

## Contas de teste Free e Plus (issue #67)

Duas opções, sem senha no Git:

- Pela tela: cadastre as duas contas e, na aba Membros, deixe uma em Grátis e passe a outra para Plus.
- Pelo script: `scripts/Prepare-DemoPlans.ps1` (passo a passo em `docs/QA-67-ACEITACAO.md`), usando a conta administradora.

## API

Contratos em `backend/API.md` (seção `/admin/*`). Testes: `backend/RadarPlural.Tests/AdminTests.cs`.
