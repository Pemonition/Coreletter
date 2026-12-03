# Moderação prévia da comunidade (#79)

## Critérios antes de implementar

- Submissões novas entram pendentes, inclusive quando o autor é administrador. Somente aprovação explícita publica.
- Feed público, salvos, denúncias e curtidas aceitam apenas posts aprovados e não ocultos.
- Autor acompanha somente suas submissões e motivo de recusa. Outro membro não recebe esse histórico.
- Administrador ativo no banco lista pendentes, aprova ou recusa com justificativa de 5–1000 caracteres. Duas decisões concorrentes não se sobrepõem silenciosamente.
- Estados e revisão são persistidos. Publicações antigas sem revisão entram pendentes na migração; nenhum texto, link ou salvo é apagado.
- Rejeição não afirma detectar malware automaticamente. IA/moderação automatizada continua futura, com contrato próprio.
- Interface exibe confirmação de envio para análise, Minhas publicações com estado/motivo, e fila de revisão na Moderação.
- Testes PostgreSQL cobrem isolamento, autorização, aprovação, recusa, motivo obrigatório e decisão duplicada.

## Impacto de publicação

A migração coloca posts legados sem revisão na fila (conteúdo não é excluído). A comunidade pode ficar vazia até os administradores revisarem os itens. Notícias RSS e vídeos do Radar não passam por esse fluxo e continuam disponíveis. Não gerar aprovação automática para contornar a revisão na demo.
