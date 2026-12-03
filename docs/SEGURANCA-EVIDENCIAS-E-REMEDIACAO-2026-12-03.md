# Issue #82 — evidência operacional e remediação

**Estado: auditoria realizada; remediação operacional pendente. Não encerrar #82 como segurança integralmente concluída.** Este documento separa alterações de código, medição real por leitura e propostas ainda não aplicadas. Nenhum grant, papel, credencial, certificado ou chave de produção foi alterado por este incremento.

## Medição real verificável

Fonte: [workflow 47183158740](https://github.com/Pemonition/Coreletter/actions/runs/47183158740), checkout `42b049d`, observação **2026-12-03 19:16:35 UTC (16:16:35 America/Sao_Paulo)**. O auditor usou somente a credencial existente do Worker. Exit code 1 foi o resultado esperado para achados, não erro de conexão e não falha da aplicação.

| Controle | Resultado observado | Conclusão permitida |
|---|---|---|
| Sessão do auditor | `transaction_read_only=true` | Consultas fixas ocorreram em transações readonly. |
| TLS do auditor | `verify-full`, raízes `system`, conexão concluída | O psql autenticou certificado/hostname do endpoint consultado. Não verifica a sessão do processo API/Worker. |
| URI original do secret Worker | `sslmode=require` | Não declara `verify-full`. Revisar o cliente Npgsql/configuração efetiva sem imprimir a URI; o auditor não alterou o secret. |
| TLS no backend PostgreSQL | `backend_tls=false` | É observação da perna backend. Compatível com terminação TLS em proxy do Neon; **não demonstra Internet em texto puro**. O handshake verify-full do auditor foi bem-sucedido. Confirmar a topologia no provedor. |
| Papel corrente | superuser false; create-role, create-database, bypass-RLS e replication true | Há capacidades administrativas desnecessárias ao Worker. Não foi demonstrada exploração, nem que exista RLS nas tabelas. |
| Propriedade/grants | 14 tabelas públicas próprias; SELECT/INSERT/UPDATE/DELETE/TRUNCATE em todas; CREATE de schema/banco true | Não é papel runtime mínimo. REVOKE de DML sozinho não remove poder implícito do proprietário. |
| Esquema | 13/13 tabelas centrais; histórico/chaves presentes; 11 migrações; head coincide | Alinhamento dos checks executados. Não é comparação completa de colunas/índices ou teste de restauração. |
| Key ring | 1 registro de chave, 0 com marcador `encryptedSecret`, 1 sem marcador | Proteção externa da chave não foi confirmada. O código auditado persistia chaves no banco sem protetor externo. Não implica ausência de cifragem de disco do Neon. Nenhum XML/valor de chave foi exportado. |
| Backup/restauração | `backup_restore_verified=false` | Nenhum ensaio de restauração foi executado pelo auditor. |

Observação adicional do **agente principal no painel autenticado nesta sessão**, comunicada a este incremento: projeto de produção Coreletter no Neon com janela de recuperação configurada em **6 horas**, **0 snapshots** e sem schedule de snapshots no plano Free. Essa inspeção confirma configuração visível, sem comprovar restauração, RPO/RTO ou cópia independente. Não foram copiadas URLs, credenciais ou dados do painel para este documento. O PostgreSQL antigo suspenso do Render não deve ser tomado como banco ativo.

## Separação de responsabilidades proposta

| Identidade | Necessidade concreta | Deve ficar fora |
|---|---|---|
| Owner de esquema / migração | Criar/alterar objetos e aplicar migrações; grupo NOLOGIN dedicado; acesso somente pelo job/operador de migração | API, Worker, navegador e execução normal do serviço. Não precisa CREATEDB/CREATEROLE/BYPASSRLS/REPLICATION para DDL nos objetos que possui. |
| Runtime API | Autenticação/perfil, administração de membros/planos pela API, comunidade/moderação, salvos/curtidas, quota, comparação e leitura de feed/vídeo; leitura/inserção do key ring | Propriedade de tabelas, CREATE de schema/banco, TRUNCATE, criação de papéis, replicação e histórico de migração. |
| Runtime Worker | Coleta/retriagem/agrupamento, lease de pipeline, gravação de auditorias simuladas e vídeos | `Members`, hashes/e-mails/papéis/planos, `DataProtectionKeys`, quota/faturamento e histórico de migração. |

**O Worker atual não lê `Members`.** A busca em `RadarPlural.Infrastructure`/`RadarPlural.Worker` encontrou apenas `PgVideoCandidates.cs` usando `MemberInterests`: `Topic` e `count(DISTINCT MemberId)` para priorizar demanda de vídeo. O template concede SELECT somente nessas duas colunas. Não concede SELECT em futuras colunas nem em `Members`. Uma view de demanda agregada pode reduzir ainda mais o acesso em evolução posterior; não existe no código atual.

Escritas necessárias do Worker: `FeedItems` (INSERT/UPDATE), `Stories` (INSERT/UPDATE/DELETE para agrupamento/leases/remoção de órfãs), `StoryAudits` (INSERT) e `StoryVideoAssets` (INSERT/UPDATE/DELETE, inclusive expiração de vídeos). Referências: `FeedItemStore.cs`, `PgStoryQueue.cs`, `PgAuditStore.cs`, `StoryVideoBatch.cs`. A API precisa INSERT em `StoryAudits` para comparação e UPDATE em `Members` para rehash/admin; não confundir essa necessidade do processo API com concessão dessas operações ao usuário Free via HTTP.

## Template revisável de grants

`scripts/security-remediation/runtime-grants.sql` é uma **proposta para aplicação pelo operador**, não workflow automático. Pré-condições: dois grupos NOLOGIN existentes e distintos, sem flags elevadas, sem objetos próprios ou memberships; owner NOLOGIN dedicado e já proprietário das tabelas/sequências públicas. Não cria papéis/credenciais, não transfere ownership e não altera memberships de logins.

O arquivo redefine apenas grants dos dois grupos indicados, preservando owner/terceiros/PUBLIC. Remove também ACLs anteriores de coluna desses grupos, pois REVOKE de tabela não elimina grants de coluna; leaks por coluna/tabela via PUBLIC causam rollback. Concede a matriz das operações atuais, sem grants amplos de DML para tabelas futuras. Exige confirmação explícita; falha e reverte se privilégios via PUBLIC/owner ou memberships derrotarem o isolamento. O grant de sequência é restrito à identidade de `DataProtectionKeys`; não libera todas as sequências ao Worker.

Exemplo **não executado em produção**, somente após revisão dos grupos, do destino e da alteração pelo operador:

```powershell
psql -X --dbname='service=coreletter-reviewed-owner' `
  --set=apply_reviewed_runtime_grants=I_REVIEWED_ROLE_SEPARATION `
  --set=api_role=reviewed_api_runtime_group `
  --set=worker_role=reviewed_worker_runtime_group `
  --set=owner_role=reviewed_schema_owner_group `
  --file=scripts/security-remediation/runtime-grants.sql
```

O serviço libpq privado é provisionado pelo operador fora do Git. Esse comando é **inadequado para o estado observado** enquanto o owner atual continuar sendo o login administrativo usado pelo Worker. Não aplicar simplesmente REVOKE no login atual: ele ainda é proprietário e pode carregar memberships administrativas. Nunca executar `REASSIGN OWNED` indiscriminado em banco compartilhado.

### Ordem das decisões/aplicação

1. Confirmar com Hugo grupos de API/Worker/owner, logins separados, acesso ao provedor, responsáveis e rollback. A provisão/troca de credenciais é tarefa operacional com entrada privada; este incremento não cria senhas ou contas.
2. Ensaiar restauração e registrar recovery point antes de mudança de ownership; inventariar proprietários, dependências e grants privadamente. Transferir somente os objetos aprovados para o owner de migração em mudança separada revisada. Preservar histórico/dados; não apagar/recriar o banco.
3. Preparar grupos runtime e testar template no ensaio. Os logins de API/Worker devem ter flags mínimas e somente o grupo respectivo; não podem manter acesso ao owner/neon-superuser por memberships diretas/indiretas, ADMIN OPTION, SET ROLE ou grants próprios. Conceder grupo restrito a login ainda elevado **não reduz** privilégios desse login.
4. Configurar `Database__MigrateOnStartup=false` na API runtime e retirar a conexão administrativa dos processos normais. Worker já não executa migrações. O job de migração usa credencial separada do runtime.
5. Para owner NOLOGIN, a sessão que cria objetos deve efetivamente estar com `current_user` igual ao owner. Uma alternativa revisável é gerar script EF idempotente e aplicá-lo pelo psql com `--command='SET ROLE "reviewed_schema_owner_group"' --file=reviewed-migrations.sql` na **mesma sessão**, usando login de migração autorizado. `SET ROLE` num psql seguido de outro processo `dotnet --migrate-only` não transfere esse estado de sessão. Não presumir default privileges do owner se objetos forem criados por outro papel.
6. Grants de tabelas futuras precisam ser revisados junto de cada migração, executados pelo owner correto; não usar default `GRANT ALL` para runtime. [ALTER DEFAULT PRIVILEGES](https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html) depende do papel que cria os objetos.
7. Trocar cada conexão no secret store/painel, sem imprimir; reiniciar os processos autorizados. Testar API completa (inclusive auth/key ring, quota, moderação e administração) e pipeline Worker em ensaio antes do cutover. Reexecutar auditoria apropriada para **cada** credencial. O auditor com o Worker restrito não deve ganhar leitura de keys/histórico só para deixar todos os checks verdes: esses checks passam a indisponíveis e exigem auditoria por identidade de operador aprovada.
8. Só depois retirar acesso administrativo antigo dos runtimes e decidir revogação/rotação operacional. Manter rollback seguro e registrar o que realmente foi aplicado. Sem alterações automáticas nesta entrega.

Permissão no schema público, TEMP/CONNECT via PUBLIC, funções e caminhos de SET ROLE merecem revisão adicional no provedor; o template não certifica todos eles. Ele rejeita CREATE público/TRUNCATE e leaks de tabelas protegidas, sem alterar ACL de terceiros para tentar esconder o problema. Referências: [GRANT](https://www.postgresql.org/docs/17/sql-grant.html), [membership](https://www.postgresql.org/docs/17/role-membership.html).

## Proteção do key ring e sessão: sequência operacional

O incremento separado de certificado documenta configuração em `CHAVES-DATA-PROTECTION.md` quando integrado. Usar os mecanismos padrão `X509CertificateLoader`, `ProtectKeysWithCertificate` e `UnprotectKeysWithAnyCertificate`; não derivar proteção de senha/URL do banco nem introduzir cifra própria. Certificado/chave privada e senha de PFX ficam em armazenamento externo ao banco e aos dumps, com acesso mínimo e recuperação testada. Falta de configuração válida quando proteção for exigida deve impedir inicialização sem imprimir valores secretos. Base: [configuração oficial ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/configuration/overview?view=aspnetcore-10.0).

Roteiro **proposto**, sem execução nesta entrega:

1. Provisionar material de proteção por canal privado aprovado; testar backup/restauração da chave privada e uma réplica nova em ambiente isolado. Não salvar certificado privado/PFX em Git ou no próprio banco protegido.
2. Ativar o protetor para **novas** chaves, manter ApplicationName e acesso compatível entre réplicas. Gerar uma nova Data Protection key pelo gerenciador padrão em ação controlada; aguardar propagação e verificar emissão/leitura de cookies com ela. Registrar somente IDs não secretos/fatos necessários, sem XML.
3. Ativar certificado não reenvolve automaticamente a chave antiga nem torna backups anteriores seguros. A chave antiga sem proteção precisa de plano de retirada; não declarar que o contador de chaves antigas desapareceu por configuração.
4. Em janela aprovada, revogar pelo gerenciador padrão as chaves antigas identificadas, **preservando seus registros** e sem executar DELETE de chaves. Isso invalida cookies protegidos por elas; usuários com sessões de até oito horas podem precisar entrar novamente. Confirmar réplicas atualizadas e reautenticação antes/depois. Sem uso de bypass de revogação.
5. Em futuras rotações do certificado, permitir leitura das chaves ainda necessárias com certificados anteriores via `UnprotectKeysWithAnyCertificate`; proteger novas com o certificado atual. Preservar capacidade de recuperação pelo período definido. Revogação de Data Protection não apaga exposição de um dump antigo nem substitui tratamento de incidente.

Nenhuma chave foi criada/revogada em produção, nenhum cookie real foi invalidado e nenhum certificado real foi provisionado por este incremento. A [documentação de proteção em repouso](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/implementation/key-encryption-at-rest?view=aspnetcore-10.0) sustenta o mecanismo, não prova ativação nesta conta.

## Critérios para conclusão de #82

- [x] Auditados código de credenciais/autorização e limitações; hardening de hash/expiração entregue na PR #90, moderação com papel atual no banco na #94.
- [x] Workflow somente leitura entregue na #96; execução real acima produziu evidência sem exportar dados sensíveis.
- [x] Plano de grants separado com teste positivo/negativo em banco descartável; proposta de proteção/retirada de keys registrada.
- [ ] API e Worker com identidades runtime mínimas efetivamente configuradas e verificadas, incluindo memberships/ownership e cliente TLS real.
- [ ] Protetor externo de Data Protection ativado/validado; rotação/revogação das chaves antigas e impacto nas sessões aprovados e verificados.
- [ ] Retenção/RPO/RTO aceitos, cópia independente/protegida conforme decisão e restauração ensaiada em destino isolado. Janela de 6 h/0 snapshots não equivale a esse ensaio.
- [ ] Evidências finais, responsáveis e riscos residuais registrados; Hugo decide encerramento após conferir os pendentes.

## Verificação deste incremento

**17 testes Python passaram**, incluindo fronteiras do novo template. `check_runtime_grants.py` passou em PostgreSQL 17 loopback isolado: grupos NOLOGIN fictícios, operações API/Worker permitidas, leitura de Members/key ring/billing/coluna extra de interesses negadas ao Worker; DDL público, TRUNCATE, histórico e escalada para owner negados aos runtimes; leak via PUBLIC faz rollback. O teste removeu apenas seu banco/grupos fictícios e o servidor local foi parado. Não é teste integral da aplicação com grants de produção. Nenhum SQL do template foi executado no banco real.
