# QA do frontend — issue 67

## Critérios de aceitação
- Texto de botões com fundo de destaque deve atingir contraste de 4,5:1 em todos os oito pares de tema/modo.
- Cartões de planos usam raio de cartão, preservando botões arredondados no Streaming.
- A página reserva a barra de rolagem durante cargas; trocar filtro mantém conteúdo até a resposta e ignora respostas atrasadas.
- Login/cadastro leva ao radar, com instrução para escolher interesses.

## Validação
- Teste de contraste calcula luminância sRGB dos tokens reais de texto, superfície e botão nos oito temas/modos. Não substitui avaliação visual de elementos com transparência, filtros ou estilos locais.
- Equipe: testar no celular e desktop, alternar filtros rapidamente, modo escuro nos quatro temas, planos Streaming, cadastro/login e seleção de interesses.
- A lista mantida durante busca ainda representa o filtro anterior até a resposta; o status de busca permanece visível.

## Pendente
Contas de demonstração seguras, clareza adicional das cotas/planos, revisão visual completa e atualização do backend por interesses. Não fecha integralmente a issue 67. Esta PR depende da PR de ilustrações e não representa deploy.

