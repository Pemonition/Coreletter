# 0005 — Narração licenciada e ilustrações editoriais

Data: 2026-11-30. Estado: implementada para integração na PR #65; CI e revisão precisam cobrir o commit atualizado antes de entrar na `main`.

## Contexto

O feed de vídeo precisa trazer mais contexto que a manchete, ter áudio acessível e apresentar apoio visual sem reutilizar fotografias das matérias. A política de ingestão 0002 permite somente RSS/Atom aprovado e guarda título, URL, data e trecho curto; não autoriza baixar páginas ou imagens.

## Decisão

- O roteiro reaproveita até três resumos de até 150 caracteres já presentes nos feeds permitidos. A voz identifica cada veículo e lê o trecho atribuído; a tela mostra o mesmo texto e a transcrição é gravada no asset. Quando o feed não tem resumo, usa a manchete e mantém a atribuição.
- A síntese é local, em português brasileiro, com Kokoro TTS (`pm_alex`) pelo CLI do HyperFrames. Kokoro-82M e seu voice pack são distribuídos sob Apache 2.0; `kokoro-onnx` sob MIT. Não há chamada de rede para uma API TTS nem credencial. Os pesos são baixados da distribuição oficial e ficam no cache do runner, não no Git.
- A telemetria anônima opcional do CLI HyperFrames é desativada no workflow de ingestão.
- A faixa tem apenas a voz, sem música ou gravação humana. Não se clona nem se imita a voz de uma pessoa identificável.
- O vídeo inclui ilustrações vetoriais abstratas, geradas pelo código do Coreletter com formas e cores originais. Não lê nem busca `og:image`, fotografia, miniatura ou screenshot da matéria; não gera lookalikes de imagens de terceiros.
- Links e nomes das fontes permanecem disponíveis no feed. A narração resume a cobertura atribuída, sem declarar que as afirmações foram verificadas.
- O asset continua limitado a 3 MiB e é removido após 72 horas. Uma falha de TTS ou um vídeo acima do limite registra falha e não publica um asset incompleto.

## Referências de licença e capacidade

- [HyperFrames — CLI TTS local e suporte a `<audio>`](https://github.com/heygen-com/hyperframes/blob/main/docs/packages/cli.mdx)
- [Kokoro-82M — licença do modelo e vozes de português brasileiro](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)
- [`kokoro-onnx` — licença MIT do runtime e Apache 2.0 do modelo](https://pypi.org/project/kokoro-onnx/)
- [HyperFrames — elementos de áudio em composições](https://github.com/heygen-com/hyperframes/blob/main/packages/core/docs/core.md)

## Consequências

- O primeiro runner baixa o modelo e o voice pack; o workflow conserva-os em cache entre execuções.
- A máquina local precisa de Python 3.12 e dos pacotes fixados em `video/requirements-tts.txt`.
- Os resumos continuam limitados ao texto fornecido pelo RSS. A coleta de matéria completa e de mídia não está incluída.
- A publicação depende da suíte .NET, do build do front-end e do job HyperFrames no CI; até aprovação e merge, a produção mantém os vídeos atuais sem narração.
