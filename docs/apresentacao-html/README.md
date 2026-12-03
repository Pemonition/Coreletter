# Coreletter — apresentação HTML

Abra `Coreletter-Apresentacao.html` em um navegador atualizado. O arquivo contém estilos, ícone, dados e código; não precisa de instalação, servidor ou internet para apresentar. O link opcional da demonstração exige internet.

- **Mapa**: seis ramos para explorar o projeto. **Apresentar**: percurso de 13 telas, com fala sugerida de 11 minutos.
- Setas avançam/voltam; M abre o mapa, N alterna notas, E abre o editor. Os atalhos não interferem nos campos de edição.
- **Editar → Aplicar alterações → Baixar HTML atualizado**: guarda uma nova cópia com os ajustes. Aplicar sozinho não salva o arquivo original. Confira o arquivo baixado antes de enviar.
- O editor permite ajustar títulos, pontos, notas, tempos e campos visuais, adicionar/reordenar telas e desfazer. JSON é uma alternativa para trabalhar em equipe: exporte, edite e importe no editor.
- Em **Mais opções**, há tela cheia e impressão/PDF, com notas opcionais. A impressão depende do navegador; revise a prévia antes de salvar.
- Papéis de fala são sugestões para ensaio, não atribuições de autoria. Confiram os nomes e os tempos juntos.

## Fonte e limites

Conteúdo revisado contra o código de `632ea32` e documentos do projeto em 2026-12-03. Isso não comprova o estado do deploy. Comparação por regras é simulada, cobrança não é real, custos são hipóteses e referências ABNT são rascunhos sujeitos a revisão. A apresentação anterior no Spaces foi preservada. Os ZIPs privados do grupo não fazem parte desta entrega.

## Manutenção no repositório

Edite `conteudo.json` e execute na raiz do Coreletter:

```powershell
node docs/apresentacao-html/build.mjs
node --test docs/apresentacao-html/content-core.test.cjs
```

`template.html`, `presentation.css` e `presentation.js` controlam estrutura, aparência e interação. O build usa o favicon existente do frontend. Não há dependências de execução externas.

## Verificação

12 telas revisadas visualmente em 1440×900, 1280×720 e 390×844; mapa, navegação, notas, edição, download e desfazer verificados no navegador via HTTP local. Cinco testes de dados/validação passaram. A abertura direta por `file://` não foi executada pelo navegador automatizado por restrição da ferramenta; a autonomia do HTML foi verificada no código. Impressão/PDF requer conferência da prévia.

## Cenário para 1.000 usuários (atualização)
Tela custo-1000 adicionada em 03/12/2026: orçamento de infraestrutura aproximado de R$ 660/mês para 1.000 MAU e hipótese de 200 DAU. Fórmulas, reservas, fontes e exclusões estão nas notas. Sem benchmark de capacidade; não são 1.000 simultâneos. Seis testes passaram; revisão visual desta nova tela não executada porque a prévia local estava desconectada.

## QR para a banca e o público
Abertura e demonstração incluem QR incorporado para https://coreletter.onrender.com e endereço clicável. O QR foi decodificado por jsQR e corresponde ao destino. Não depende de serviço de QR externo. Se o link de demonstração for alterado no editor, o QR antigo é ocultado para evitar direcionamento incorreto; a equipe deve regenerar demo-qr.json e reconstruir o HTML para um novo destino.

## Guias individuais
Execute node docs/apresentacao-html/build-guides.mjs para gerar guias/hugo.html, henrique.html, davidy.html, lindomar.html e guias.html. Cada guia tem falas, links de telas, transições, lembretes, perguntas, cronômetro manual, fonte ajustável, download HTML e impressão. Não sincroniza com o projetor; use outra tela. A divisão é sugestão de fala, não autoria. Os links de navegação são absolutos para funcionar também no HTML baixado; navegação entre páginas exige internet.
