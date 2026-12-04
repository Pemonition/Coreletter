# Imagens editoriais e seleção dos vídeos

## Entrega de 01/12/2026

Cada cartão de história, notícia na linha do tempo, notícia guardada e item do feed personalizado recebe uma ilustração vetorial original correspondente ao tema. Publicações da comunidade também têm esse apoio visual. Temas conhecidos têm desenhos próprios: chip/robô (IA), computador (tecnologia), frasco (ciência), planeta (espaço), gráfico (economia), globo (Brasil e mundo) e lâmpada (curiosidades). Tema desconhecido usa um jornal genérico.

A legenda informa que é ilustração temática, não fotografia do acontecimento. Isso é um primeiro nível de relação com a notícia, pelo tema: não é geração individual de imagem que reconstrói o evento. Não há hotlink, download de fotos, chamada de IA nem custo de API. Título e tema são renderizados como dados pelo Angular, sem HTML fornecido pela fonte. O SVG possui descrição acessível e escala com o cartão.

`news-visual.ts` escolhe somente temas permitidos; `news-illustration.ts` contém os desenhos locais compartilhados. Testes cobrem normalização de temas, nomes desconhecidos e entrada semelhante a URL/script. A CI executa esses testes e o build.

## Seleção de vídeos (atualizada na branch de 02/12/2026)

Regra conferida em `StoryVideoBatch.cs` e `.github/workflows/ingestao.yml`:

- GitHub Actions agenda coleta a cada três horas, no minuto 17, e depois chama `--gerar-videos --lote 4`. Agendamento pode sofrer atraso; não é promessa de horário exato. Também há execução manual.
- Requer conexão de ingestão configurada; sem ela o workflow não grava nem gera vídeo.
- A história deve ter pelo menos duas fontes; o worker confirma que são fontes distintas antes de renderizar.
- A última publicação da história precisa estar nas últimas 72 horas.
- Na extensão de 02/12: temas seguidos recebem prioridade, com uma história por tema antes de repetir e preferência pelos temas menos recentemente atendidos; sem interesses, ordem global por novidade. Critérios em `INTERESSES-E-COBERTURA.md`. Até quatro candidatas por lote; pode haver menos vídeos concluídos se houver falhas.
- Vídeo pronto é reutilizado. Em processamento/enfileirado há uma janela de uma hora; falhas aguardam seis horas antes de nova tentativa.
- O MP4 precisa ter até 3 MiB. O estado pronto só é gravado depois da geração bem-sucedida.
- A limpeza usa a idade da última publicação da história, não uma garantia de 72 horas completas após renderizar.

O vídeo é compartilhado por história; os interesses escolhem quais histórias aparecem para cada pessoa. Selecionar um interesse não inicia um render exclusivo nem garante vídeo para toda notícia. A interface mantém as fontes disponíveis quando não há vídeo.

## Som e apresentador

O pipeline de notícias já prevê narração Kokoro local em português e áudio associado à composição HyperFrames. A existência desse código não prova que cada MP4 antigo possui faixa de áudio: validar os artefatos finais separadamente.

Um apresentador sintético é uma etapa diferente: exige um gerador de avatar/vídeo e sincronização labial, depois composição com HyperFrames. HyperFrames não cria automaticamente uma pessoa realista apenas por adicionar um rosto. Não foi integrado provedor de avatar, serviço pago nem rosto de pessoa real. Se essa fase for aprovada, usar personagem original, identificação de apresentador/voz sintéticos e conteúdo atribuído às fontes; não encenar imagens como prova do acontecimento.

## Ordem das próximas melhorias

1. Esta entrega: imagens temáticas mínimas e explicação da elegibilidade/agenda dos vídeos.
2. Validar visualmente a demonstração autenticada e a faixa de áudio dos MP4 finais.
3. Imagens específicas por notícia, somente com procedência/licença e um fallback local.
4. POC de apresentador sintético com custo, ferramenta e revisão definidos pelo grupo. Sem contratação ou publicação automática nesta entrega.
