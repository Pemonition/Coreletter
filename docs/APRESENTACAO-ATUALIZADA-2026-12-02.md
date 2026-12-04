# Coreletter — proposta atualizada para a apresentação

Referência de código: main após PRs #75/#76/#77; guia de primeiro acesso e recuperação de filtros em branch separada. Material de ensaio, não comprovação de deploy. Duração proposta de 10 minutos, ajustável ao tempo que o professor confirmar. Divisão de fala não equivale à autoria de implementação.

## Mensagem para encaminhar à equipe

Pessoal, vamos apresentar uma história coerente: problema, percurso da pessoa usuária, funcionamento interno, qualidade e limites. Cada integrante prepara sua fala, um trecho de código e um teste que consegue explicar. Usaremos a mesma versão e contas fictícias conferidas antes do ensaio. Esportes e outros interesses só entram como recurso entregue após a PR correspondente ser validada. Precisamos ensaiar com cronômetro e guardar uma gravação do fluxo como plano B.

## Fio condutor

**Coreletter organiza notícias por interesses e permite consultar diferentes fontes em um mesmo lugar.**

Não afirmar que o produto determina a verdade, detecta toda parcialidade ou usa IA real na comparação atual. O leitor tem acesso às referências e aos limites do resultado.

## Ajuste após o feedback relatado em 02/12

O grupo relata que a apresentação será em 03/12 e que o professor pediu destaque para **moderação** e **Worker**. Confirmar data/duração com a equipe. Priorizar estabilidade, ensaio e demonstração desses dois fluxos antes de prometer as novas issues #78–#83.

- **Worker (Davidy):** mostrar catálogo RSS permitido, agendamento e as etapas coleta/triagem/agrupamento/vídeo. A leitura do feed não dispara um render por pessoa. Ter log ou captura de execução anterior para explicar sem esperar o processo ao vivo.
- **Moderação (Henrique):** mostrar denúncia e ocultação por administrador, somente com dados fictícios e papel conferido. Aprovação de toda publicação antes de aparecer é proposta na issue #79, não confundir com o fluxo existente.
- **Segurança:** explicar controles comprovados por código/testes (hash de senha, autorização no servidor e isolamento), sem afirmar que não há riscos ou que ocorreu auditoria completa. O comentário do professor originou a issue #82 e precisa de exemplos concretos antes de declarar a correção.
- As imagens/áudios omitidos no ZIP não fornecem evidência adicional; não inventar o que o professor teria dito neles.

## Sequência e falas propostas

| Tempo | Quem | Slide/ação e fala de apoio |
| --- | --- | --- |
| 0:00–1:00 | Hugo | **Problema e público.** “Encontramos notícias espalhadas por vários veículos. É trabalhoso acompanhar nossos interesses e comparar como cada fonte apresenta um assunto. O Coreletter reúne essas referências em um percurso único.” |
| 1:00–3:00 | Henrique | **Percurso do usuário.** Mostrar cadastro/login, interesses, feed, abertura de fontes e vídeo. “Escolho o que acompanhar. O sistema filtra o catálogo disponível. Posso consultar as fontes e assistir ao vídeo de uma história quando ele já foi preparado.” |
| 3:00–5:00 | Davidy | **Interface e arquitetura.** Mostrar temas, modo escuro e painel Aparência por teclado. Explicar Angular, API C#, PostgreSQL e Worker. “Mantivemos um monólito modular. A API aplica autenticação e regras. O Worker faz a coleta e prepara mídia fora da requisição de leitura.” |
| 5:00–7:00 | Lindomar | **Comparação, planos e qualidade.** Abrir uma comparação simulada e explicar uma quota/teste. “O comparador atual usa regras sobre manchetes e resumos. Uma comparação nova consome quota definida pelo servidor. Ler um resultado pronto não deve cobrar outra execução.” |
| 7:00–9:00 | Hugo + equipe | **Demonstração técnica curta.** Henrique mostra denúncia/ocultação com conta administrativa fictícia; Davidy mostra uma execução já concluída do Worker. Se houver tempo, abrir um teste e as estatísticas. Não executar render de vídeo ao vivo como dependência da demo. |
| 9:00–10:00 | Todos/Hugo | **Aprendizados e evolução.** “O feedback dos testes revelou problemas de contraste e navegação. Integramos melhorias em PRs com CI. Agora evoluímos a cobertura dos interesses. Comparação real por IA, cobrança e ampliação premium exigem validação própria.” |

## Estrutura visual sugerida (8 telas)

1. Nome e problema que resolvemos.
2. Uma pessoa escolhe seus interesses e encontra fontes relacionadas.
3. Percurso do produto, com capturas reais conferidas no dia.
4. Arquitetura: navegador, API, PostgreSQL, Worker e feeds permitidos. Identificar HyperFrames/TTS como geração assíncrona.
5. Demonstração: fontes, comparação simulada e vídeo pronto.
6. Regra de quota, autorização e um teste explicado.
7. Melhorias vindas do feedback: contraste, cards compactos, gradientes e acessibilidade.
8. Limites atuais e próximos passos priorizados.

Usar tipografia grande, pouco texto, gradientes Aurora/Oceano/Pôr do sol como detalhe e contraste medido. Conteúdo principal permanece legível sem efeitos ou animação. Aplicar as dicas do professor sem criar dependência de instalação durante a apresentação.

## O que existe no código hoje

- Feed público, comunidade, cadastro/login, interesses persistidos e feed pessoal.
- RSS/Atom de catálogo permitido, triagem/agrupamento e fontes de cada história.
- Comparação simulada, quota no servidor, planos sem cobrança real.
- Vídeos por história com narração local e HyperFrames, preparados em lotes e abertos em modal.
- Temas, gradientes, modos e painel Aparência com diálogo nativo.
- Código administrativo para membros, troca Free/Plus e estatísticas. Mostrar somente se papel, dados fictícios e versão publicada forem conferidos.

Código presente não comprova produção. Conferir a instância usada no ensaio e registrar o commit demonstrado. Não usar contagens de testes/notícias/usuários antigas como se fossem atuais.

## Limites que precisam ser ditos

Comparação simulada e análise sobre metadados/resumos; concordância entre fontes não prova verdade. Vídeos exigem pelo menos duas fontes e processamento, e não chegam instantaneamente para cada pessoa. O workflow está agendado a cada três horas, sujeito à execução do GitHub e à disponibilidade das fontes. Arquivos de histórias antigas expiram. A existência de um interesse não garante cobertura ou vídeo. Pagamentos ainda não cobram dinheiro real. Não afirmar que pedidos de novos interesses ou dashboards futuros já foram entregues.

## Checklist e plano B

- [ ] Confirmar duração e data com o professor.
- [ ] Fixar versão do código e validar URL/saúde do banco da instância de apresentação.
- [ ] Preparar contas fictícias Free/Plus e conta administrativa, sem mostrar senhas.
- [ ] Escolher uma história com duas fontes, comparação pronta e MP4 reproduzível com som.
- [ ] Testar o fluxo no computador/projetor e no celular.
- [ ] Cada pessoa explicar seu trecho de código e um teste, incluindo o motivo do teste.
- [ ] Ensaiar a sequência inteira com cronômetro e transições de fala.
- [ ] Gravar 90–120 segundos do percurso e guardar MP4/capturas locais antes do evento.
- [ ] Abrir plano B sem internet. Se usar stack local, pré-carregar dados fictícios/permitidos e conferir o README; um site em Render depende de internet.

## Voz e HyperFrames

São opcionais. Sugestão: abertura de 15 segundos com o nome e a proposta, narrada por voz sintética identificada ou pela equipe. Um vídeo de exemplo já renderizado reforça o produto. Não substituir as falas dos alunos por narração sintética e não criar porta-voz que pareça uma pessoa real sem autorização. Uma gravação simples da demo tem prioridade sobre uma abertura animada.

## Perguntas prováveis

- **Por que C# e Angular?** Conhecimento do grupo, API e interface separadas por contratos, validação e testes.
- **Por que monólito modular?** Prazo e equipe pequena, transações de quota no banco e interfaces entre módulos. Não alegar microsserviços implantados.
- **Como evita buscar qualquer URL?** Coleta de RSS/Atom permitidos e fetcher com validação de domínio, IP, redirecionamentos, tamanho e tempo. Compartilhar link não inicia scraping irrestrito.
- **Por que uma notícia não tem vídeo?** Pode faltar segunda fonte, ser antiga, ainda não ter sido selecionada para o lote ou ter falhado. Explicar o estado real.
- **O que é premium?** No código atual, quota e temas; concessão administrativa serve à demonstração. Novos diferenciais são hipóteses até implementação e validação.
- **Como evoluir pelos usuários?** Registrar sugestão, priorizar, definir aceite, criar PR, testar e comparar o resultado com o problema relatado.
