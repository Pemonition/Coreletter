# Filtros da página inicial (#86)

## Critérios antes da correção

- Página inicial carrega o catálogo `/api/topics` de forma independente das notícias.
- Esportes e os demais temas aparecem; clicar filtra notícias/histórias, sem remover curtidas ou referências.
- Falha do catálogo informa o problema, mantém feed geral e permite tentar novamente.
- CI executa regressão no navegador sobre o build real, incluindo navegação de ida/volta.

## Diagnóstico

Em 2026-12-03, navegador público mostrou apenas Todos os temas apesar de `/api/topics`
retornar oito opções e readiness 200. O merge das curtidas substituiu a inicialização
que carregava os temas por `load()` apenas. A correção restaura a chamada independente,
preserva as curtidas e acrescenta retry. A fixture Test-QuickStart exige Esportes após
abrir/reabrir a página, evitando repetir essa perda em uma futura integração.

Validação e publicação serão registradas após execução; não fechar a issue só pelo código.


## Ferramentas de verificação

Playwright 1.63.0 fixado como dependência de desenvolvimento para executar a
regressão de navegador na CI. PostCSS atualizado de 8.5.6 para 8.5.34 após
`npm audit` apontar avisos de leitura indevida de sourcemaps e XSS; não foi usado
`audit fix --force`. Aviso primário: https://github.com/postcss/postcss/security/advisories/GHSA-r28c-9q8g-f849.
Não há evidência de exploração na aplicação. A atualização é preventiva no tooling.


CI usa Chrome já instalado na imagem oficial Ubuntu do GitHub, evitando apt/download
adicional de navegador (uma execução inicial ficou presa nesse download apesar de
outra execução idêntica passar). O teste continua usando navegador real e falha se
Chrome não estiver disponível; não há skip silencioso. Catálogo oficial da imagem:
https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md.
Edge local: guia/filtros/retry, revisão, ABNT e cards de planos passaram sobre build
produção. `npm audit` final: zero vulnerabilidades conhecidas. Build produção passou.
