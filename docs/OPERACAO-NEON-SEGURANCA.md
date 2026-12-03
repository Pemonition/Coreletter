# Verificação operacional de segurança e restauração — issue #82

Runbook para o operador. **Não executado no ambiente real.** O handoff registra Neon como banco atual, informado por Hugo; o PostgreSQL antigo suspenso do Render não deve ser tratado como banco ativo. `render.yaml` é um blueprint histórico, não inventário confiável dos recursos atuais.

## Evidência pública e evidência da conta

O [Neon documenta TLS e cifragem AES-256 em repouso](https://neon.com/docs/security/security-overview). Isso descreve o provedor, sem comprovar endpoint, credenciais, grants, exportações locais ou restauração desta conta. O [histórico de recuperação depende da configuração/plano](https://neon.com/docs/postgres/backup-restore/history-window); registrar a janela efetiva do projeto no painel, sem presumir retenção de dias a partir do nome do plano. Nenhum serviço pago ou mudança de infraestrutura foi ativado.

## 1. Identificar e verificar sem alterar

No painel do operador, confirmar o projeto/branch/database Neon que o serviço Render realmente usa e se o Worker usa o mesmo destino. Não colar URLs ou capturas com credenciais no Git/chat. Registrar somente data, responsável e resultado de cada controle.

Pela conexão do papel de execução, executar privadamente consultas somente de leitura:

```sql
SELECT ssl, version, cipher
FROM pg_stat_ssl WHERE pid = pg_backend_pid();

SELECT rolsuper, rolcreatedb, rolcreaterole, rolreplication
FROM pg_roles WHERE rolname = current_user;

SELECT privilege, has_table_privilege(current_user, 'public."Members"', privilege)
FROM unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) AS privilege;
```

`ssl=true` verifica transporte da conexão consultada; não prova que o cliente valida certificado/hostname nem que API e Worker usam a mesma configuração. Conferir a validação no cliente e cadeia de proxy separadamente. A API usa Npgsql: não trocar modos de TLS sem testar compatibilidade do certificado com o hostname. Usar conexão direta para a auditoria de grants quando necessário; pooling não substitui autorização.

Comparar privilégios com os comandos realmente necessários a cada serviço. Migração necessita DDL; runtime não deve possuir capacidade de criar papéis/bancos. Preparar qualquer redução de grants em ambiente descartável antes de aprovação/aplicação. Conferir também propriedade de tabelas e acesso a `DataProtectionKeys`, não somente `Members`.

## 2. Exportar para destino protegido

Definir previamente responsável, frequência, retenção, RPO, RTO e local de armazenamento cifrado com acesso restrito, fora do repositório. Chaves de Data Protection também são dados sensíveis. `pg_dump -Fc` comprime/arquiva; **não cifra** o arquivo.

O [procedimento oficial de exportação do Neon](https://neon.com/docs/manage/backup-pg-dump) usa `pg_dump`/`pg_restore` e conexão direta, sem pooler. Usar cliente compatível com a versão do servidor. Para evitar credenciais no histórico/linha de comando, o operador pode provisionar previamente os serviços libpq abaixo em arquivo privado fora do Git, com autenticação pelo mecanismo seguro escolhido. Este documento não cria nem lê esses arquivos.

Exemplo a executar somente após confirmar os dois serviços e o destino protegido:

```powershell
# Service "coreletter-backup": conexão direta de origem, somente para exportação.
# $backupDirectory: pasta cifrada já aprovada pelo operador, fora do Git.
$dumpFile = Join-Path $backupDirectory ('coreletter-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.dump')
pg_dump --dbname='service=coreletter-backup' --format=custom --file=$dumpFile
if ($LASTEXITCODE -ne 0) { throw 'Backup export failed' }
pg_restore --list $dumpFile
if ($LASTEXITCODE -ne 0) { throw 'Backup catalog unreadable' }
Get-FileHash -Algorithm SHA256 -LiteralPath $dumpFile
```

Arquivo criado, catálogo legível e hash não comprovam restauração. Guardar hash e data em registro privado; não versionar dump nem conteúdo do banco.

## 3. Restaurar sem substituir produção

O operador prepara previamente um banco **novo e vazio**, isolado e sem acesso de usuários, com destino conferido. Não usar o serviço de origem como destino. A criação de recursos/consumo/custos depende de aprovação; os comandos abaixo não foram executados por agentes.

```powershell
# Service "coreletter-restore-drill": exclusivamente o banco vazio de ensaio.
$restoreDatabase = psql --dbname='service=coreletter-restore-drill' -Atc 'SELECT current_database()'
if ($LASTEXITCODE -ne 0 -or $restoreDatabase -notmatch '^coreletter_restore_drill_[0-9]{8}$') {
    throw 'Unexpected restore target; stop and inspect private service configuration'
}
# A trava de nome é adicional: o operador ainda deve conferir host/projeto/destino vazio.
pg_restore --dbname='service=coreletter-restore-drill' --exit-on-error --no-owner --no-privileges $dumpFile
if ($LASTEXITCODE -ne 0) { throw 'Restore drill failed' }
```

Não usar `--clean`, `DROP`, rollback de branch raiz ou restauração sobre produção para ensaiar. Revisar/reaplicar grants mínimos no destino conforme plano aprovado; `--no-privileges` não comprova permissões corretas.

No banco restaurado, conferir histórico de migrações, contagens coerentes com o instante do backup, integridade de relacionamentos e casos representativos. Não comparar contagens com produção que continuou recebendo escritas como se fossem do mesmo instante. Iniciar a API isolada com migrações automáticas e bootstrap administrativo desabilitados; conferir readiness, feed e autenticação com conta de teste aprovada, sem envio de e-mails/Worker/provedores externos. Não promover nem alterar contas reais.

Registrar duração total, ponto recuperado, controles executados, falhas e se RPO/RTO foram atendidos. O resultado deve identificar explicitamente o ensaio e a data. Limpeza do banco/dump depende da política aprovada; este runbook não autoriza exclusão de dados.

## 4. Chaves e recuperação de sessão

O key ring fica no banco e não tem proteção externa configurada no código atual. Antes de declarar proteção contra vazamento completo de banco/backup, escolher mecanismo externo de proteção/rotação e recuperação das chaves, compatível com as réplicas. Restaurar um backup pode recuperar chaves antigas: definir política de invalidação de sessões no incidente, sem excluir chaves improvisadamente. Não há revogação individual de ticket implementada.

Issue #82 continua com itens operacionais abertos até haver evidência desse procedimento, permissões e configuração efetiva. Documentação pública do provedor não substitui o ensaio da conta.
