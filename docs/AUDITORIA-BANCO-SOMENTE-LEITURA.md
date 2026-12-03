# Auditoria operacional por agregados — issue #82

## Escopo e execução

O workflow manual `security-audit.yml` usa o secret **existente** `INGESTAO_DATABASE_URL`, já usado pelo Worker. Ele só executa na referência `main`, após integração e revisão. Não recebe conexão/SQL por input, não cria credenciais, não concede permissões, não migra/restaura/copia dados e não modifica configuração de produção. A aplicação não é iniciada.

```powershell
# Após revisão e merge, o operador autorizado dispara na main:
gh workflow run security-audit.yml --repo Pemonition/Coreletter --ref main
gh run list --repo Pemonition/Coreletter --workflow security-audit.yml --limit 1
```

Esse comando não foi executado nesta entrega. Ler o JSON do step/summary da execução, mantendo o link como evidência com data. O ambiente efetivo auditado será o destino atual daquele secret; isso não comprova que a API usa a mesma credencial nem o mesmo endpoint. O handoff informa Neon como banco atual; o Render PostgreSQL antigo suspenso não deve ser assumido ativo.

## Limites de acesso e saída

- `psql -X` ignora startup files; consultas fixas do repositório usam transação explícita `READ ONLY`, timeout de comando de 10 s e de lock de 2 s, encerrando com `ROLLBACK`.
- A URL nunca é passada como argumento de processo, impressa ou salva em arquivo. O subprocesso recebe a credencial existente somente no ambiente efêmero do runner. Não reutiliza `PGSERVICE`, `PGHOSTADDR`, `PSQLRC` ou opções arbitrárias da URL. Não há `set -x`, diagnóstico bruto ou artifact de dados.
- O formato aceito é URI PostgreSQL com TLS (`require`, `verify-ca`, `verify-full`), mais `channel_binding` opcional. Formatos alternativos/opções desconhecidas/duplicadas e TLS fraco são rejeitados antes da conexão. O auditor **sempre** força `PGSSLMODE=verify-full` e `PGSSLROOTCERT=system`, mesmo se a URI contiver `require`/`verify-ca` ou não declarar modo. Não herda `SSL_CERT_FILE`/`SSL_CERT_DIR`. Requer libpq 16+ com trust store do sistema; cliente/certificado incompatível falha sem downgrade. A URI original não é modificada no secret.
- Só saem booleanos/contagens validados por esquema fechado, mais rótulos estáticos/data do relatório. Valores/nome de usuário, host, banco, tabelas individuais, XML de chaves, hash de senha, connection string e PII não são exportados. Stderr bruto é suprimido inclusive em falhas; diagnosticar privadamente, sem relaxar essa proteção.
- A credencial continua sendo a existente; o modo read-only desta sessão não transforma seu papel em papel de menor privilégio. Encontrar excesso de privilégio não autoriza corrigi-lo automaticamente.

## O que o relatório mede

| Campo | Evidência e interpretação |
|---|---|
| `transaction_read_only` | Precisa ser true antes de consultar histórico/chaves. Caso contrário, encerra. |
| `client_tls_mode` / `client_trust_roots` / `client_hostname_validation_configured` | Psql da auditoria força `verify-full` com raízes `system`: sem validar certificado/hostname, a conexão falha. Não é inspeção de TLS do processo API. |
| `source_uri_sslmode` | Apenas o modo declarado no secret Worker, ou null se ausente. `require`/ausência não confirmam validação de hostname do cliente Worker e geram achado; não enfraquecem o psql desta auditoria. |
| `backend_tls` | Observação de `pg_stat_ssl` para o backend da sessão. Pode ser null/false atrás de proxy; exige análise da arquitetura e não permite concluir, sozinho, que houve tráfego público sem TLS. |
| `role` | Flags do papel corrente: superuser, criação de papel/banco, bypass RLS, replicação e login. Não é auditoria completa de todos os caminhos de `SET ROLE`, grants de funções ou serviços do provedor. |
| `grants` | Contagens agregadas de tabelas públicas próprias/acessíveis para SELECT/INSERT/UPDATE/DELETE/TRUNCATE e capacidades CREATE de schema/banco. Não imprime nomes nem conteúdo. |
| `schema` / `migrations` | Presença das 13 tabelas centrais, tabela de chaves/histórico e igualdade do maior ID de migração com o head do checkout main. Não compara cada coluna/índice/constraint. |
| `keyring` | Contagens totais, registros `<key>` e presença/ausência do marcador `encryptedSecret`, sem devolver XML. Marcador não prova força, gestão externa, validade ou recuperabilidade da chave de proteção. |
| `unavailable_checks` | Leituras de histórico/keyring sem acesso ou inválidas ficam desconhecidas (`null`), com flags para revisão. Não converte falta de permissão em zero registros ou controle aprovado. |
| `backup_restore_verified` | Sempre false: esta auditoria não copia/restaura produção e não verifica retenção/backups do provedor. |

`requires_review` lista achados/controles não confirmados. Exit code **1** significa que o relatório foi obtido mas exige revisão; **2** indica falha segura de execução/configuração. Não usar `continue-on-error` nem interpretar um job vermelho como falha da aplicação. Não interpretar ausência de achados como certificação: permanecem os limites acima.

Para os itens que exigem acesso ao painel, cifragem de exportações e restauração isolada, seguir `OPERACAO-NEON-SEGURANCA.md` quando integrado. #82 permanece aberta até evidência operacional suficiente; nenhuma restauração foi afirmada.

## Validação realizada

15 testes Python passaram: TLS/opções inválidas, conexão sempre com certificado/hostname verificados via raízes do sistema mesmo com URI mais fraca, ausência de credenciais nos argumentos, supressão de erros/timeouts, whitelist de saída, falta de confirmação readonly, checks indisponíveis, achados e fronteiras de workflow/SQL. O CI executa esses testes sem secrets.

As três consultas foram executadas em PostgreSQL 17 **local isolado**, com tabelas e XML inteiramente fictícios. Verificados: JSON agregado/sem XML, detecção de tabelas/head, contagem de chave com/sem marcador e bloqueio de INSERT por transação readonly; 3 registros fictícios permaneceram inalterados. O servidor local foi parado após o ensaio. Esse teste usa helper separado `scripts/security-audit/check_sql.py` com host loopback e porta de ensaio fixa; não é caminho alternativo do runner de produção, que não aceita TLS desativado.

Referências primárias consultadas: [psql](https://www.postgresql.org/docs/17/app-psql.html), [variáveis libpq](https://www.postgresql.org/docs/17/libpq-envars.html) e [formato das chaves ASP.NET Data Protection](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/implementation/key-storage-format). São documentação de mecanismos, sem evidência sobre a conta efetiva.
