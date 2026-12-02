# Aparência acessível — critérios e feedback da equipe

## Critérios definidos antes da implementação

- O painel abre como diálogo nativo modal e recebe foco; Tab/Shift+Tab não alcançam a página de fundo.
- Escape, Fechar e clique fora fecham; o foco retorna ao botão Aparência. Clicar no conteúdo não fecha.
- O painel se mantém utilizável em 320px e com zoom de 200%, sem rolagem horizontal; rolagem do fundo bloqueada enquanto aberto.
- Tema, modo e filtro selecionados recebem indicação textual além da cor. Preservar os sete temas, os gradientes do professor e as regras Free/Plus existentes.
- Opções de modo/filtro têm rótulos/grupos claros, toque confortável e foco visível; não adicionar animação obrigatória.
- Nenhuma instalação global de skill, dados reais, alteração de API, quota ou acesso público ao feed.

## Origem da avaliação

Aplicação manual dos critérios de Jakub `better-accessibility` (SKILL.md e focus-and-keyboard.md), commit `672ae44ace6aaed65b86cbb1e2fd6fbea0e79578`: https://github.com/jakubkrehel/skills/tree/672ae44ace6aaed65b86cbb1e2fd6fbea0e79578/skills/better-accessibility. Os arquivos foram lidos e inspecionados; nenhum instalador executado ou skill copiada para o projeto.

## Feedback conciliado

Revisão do ZIP fornecido (somente texto, sem copiar o histórico privado) e das issues #67/#70 em 02/12. Falas de chat são relatos e propostas, não autorização técnica nem prova de execução.

| Pedido | Estado e tratamento nesta branch |
| --- | --- |
| Professor: identidade visual com gradientes | Já em main pela PR #72; preservar Aurora, Oceano e Pôr do sol |
| Davidy: cards compactos, vídeo em modal e cargas estáveis | Já integrado na PR #73; não refazer nem substituir o player |
| Remover cabeçalho duplicado do radar | Já integrado; manter a navegação atual |
| Contraste e clareza Free/Plus | Incrementos anteriores integrados; reforçar seleção textual e resumo do acesso no painel Aparência |
| Davidy relata recuperar acesso à conta em 02/12 | Relato não comprova papel administrativo; conferir acesso real antes do ensaio |
| Diferenciar mais os planos e exigir login Free para ler notícias | Proposta pendente de decisão do tech lead/sênior: contradiz a leitura pública atual. Não alterar acesso nem prometer benefícios não implementados |
| Contas Free/Plus, validação visual e deploy da instância | Continuam na checklist da issue #67; esta branch não provisiona contas ou publica |
| Atualização de notícias/vídeos pelos interesses | Backlog separado; nenhuma geração instantânea prometida |

## Roteiro da equipe

Davidy: revisar preservação dos temas e fluxo por teclado; Lindomar: conferir comportamento das duas faixas de plano; Henrique: testar painel em celular, zoom e retorno do foco. Registrar passos, esperado/observado e capturas fictícias. Fechar issues somente após validar todos os seus critérios.

## Verificação

- `npm test --prefix frontend`: 9 testes Node aprovados e build Angular de desenvolvimento aprovado.
- `scripts/Test-Appearance.mjs`: navegador Edge headless em contexto descartável, bundle Angular real e API fictícia local; requisições externas bloqueadas. Passaram foco inicial, fundo inerte, Tab/Shift+Tab, Escape, Fechar, clique fora e retorno do foco, 7 temas × 2 modos, estados textuais, Free sem botões Plus e link para planos liberando a rolagem.
- Refluxo sem rolagem horizontal em 320/390px e zoom CSS 200%; foco visível em cores forçadas; preferência de movimento reduzido. Capturas desktop/mobile conferidas visualmente. Não equivale a teste de zoom real do navegador.
- Playwright já disponível na máquina; nenhum instalador de skill executado. Nenhuma API ou conta real foi acessada.
- Não verificado: leitor de tela real, dispositivo físico, zoom real do navegador e deploy. Não presumir conformidade WCAG completa.

### Reexecutar o teste de navegador

Execute da raiz, após o build Angular. Requer Playwright disponível fora do projeto e Edge instalado; não usa perfil pessoal. Configure o caminho para a instalação de teste que você já usa:

```powershell
$env:PLAYWRIGHT_MODULE_PATH = Read-Host 'Caminho absoluto do index.mjs do Playwright de testes'
$env:APPEARANCE_QA_OUTPUT = Join-Path $env:TEMP 'coreletter-appearance-qa'
node scripts/Test-Appearance.mjs
```

Também aceita resolução normal do módulo `playwright` se disponível no ambiente. As capturas ficam fora do código por padrão em `artifacts/appearance-qa` (ignorado no Git), ou no diretório configurado. A API fictícia é encerrada ao final do teste.

### Capturas com dados fictícios

![Painel no desktop](qa/appearance-20261202/desktop-dark.png)

![Painel em 320px](qa/appearance-20261202/mobile-dark.png)

Build de produção Angular também aprovado.
