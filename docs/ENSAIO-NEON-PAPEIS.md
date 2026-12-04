# Ensaio de papéis no SQL Editor Neon — rollback obrigatório

Arquivo pronto para revisão/SQL Editor: `scripts/security-remediation/neon-copy-rehearsal.sql`. **Executar somente na cópia `audit-restore-20261203`**, nunca no pai de produção. O agente principal confirmou essa cópia no painel; este incremento apenas preparou e testou o arquivo localmente.

## Antes de executar

1. Confirmar visualmente a branch da cópia no seletor Neon. Os guards `current_database() = neondb` e `current_user = neondb_owner` são adicionais: esses nomes podem existir tanto na cópia quanto na produção e **não provam isolamento da branch**.
2. Conferir que o arquivo termina em `ROLLBACK` seguido de verificação por agregados. Não trocar por COMMIT no ensaio. O arquivo é SQL puro, sem comandos psql, senha, URL, ID de projeto ou consulta de dados pessoais.
3. Executar o arquivo inteiro na mesma sessão. Se ocorrer erro, executar ROLLBACK antes de qualquer nova tentativa; investigar a mensagem sem mudar para produção ou remover guards para obter sucesso.

## O que é ensaiado

- Cria transacionalmente três perfis **NOLOGIN**, sem flags administrativas: `coreletter_owner`, `coreletter_api_runtime`, `coreletter_worker_runtime`. Falha antes se qualquer um já existir.
- O operador atual recebe membership no owner com INHERIT/SET explícitos; mantém controle durante a transição. O owner recebe CREATE/USAGE do schema para migrações futuras.
- Transfere somente as 14 tabelas centrais/histórico e sequências pertencentes a elas para o owner. Não usa REASSIGN OWNED, não transfere propriedade do banco nem objetos de controle do Neon. O resumo exige que o dono do banco continue sendo o operador original.
- API e Worker recebem a matriz mínima atual. Worker lê somente Topic/MemberId dos interesses e não acessa Members/key ring/quota/histórico. A API lê/insere keys; runtime não ganha DDL público, TRUNCATE ou owner membership.
- Guards rejeitam flags/memberships/ownership indevidos e leaks por PUBLIC, inclusive ACL de coluna. Nenhuma ACL de terceiros/PUBLIC é removida para mascarar falha.
- Retorna somente contagens e booleanos. Depois de ROLLBACK, confirma que os três perfis não existem e o dono do banco está preservado. Nenhuma credencial/login é criada.

## Resultado esperado

Primeiro resumo: três perfis NOLOGIN sem flags elevadas, zero objetos de runtime, 14 tabelas públicas do owner, database_owner_unchanged/operator_inherits_application_owner true e booleanos de acesso esperado true. Segundo resumo: rehearsal_roles_absent_after_rollback e database_owner_restored_to_operator true.

Esse resumo comprova os checks de ACL/DDL do ensaio. Não comprova login Npgsql, tráfego real da aplicação ou funcionamento integral de migrações/Worker. Não alterar conexão de produção a partir de um ensaio com rollback.

## Logins e aplicação posterior

A [documentação do Neon sobre roles](https://neon.com/docs/manage/roles) distingue perfis SQL restritos de papéis administrativos criados por padrão no Console/API. Estes perfis NOLOGIN não geram senhas utilizáveis. A provisão posterior de aliases LOGIN separados exige SQL manual com senha nova inserida **somente por Hugo**, por canal privado/takeover, e membership apenas no perfil correspondente. Não basear o plano em reset_password automático para perfis SQL sem senha, em senhas pré-hash ou em `\password` psql; compatibilidade precisa seguir o provedor.

Antes de qualquer variante persistente: revisar cópia/resultado, preparar arquivo de aplicação separado, validar identidades e plano de rollback, fazer entrada manual de secrets e testar as conexões. Não converter este arquivo em COMMIT e presumir que ele basta para o cutover. Alterar propriedade do banco/control plane não faz parte da mudança proposta.

## Validação local realizada

`check_neon_copy_rehearsal.py` passou com PostgreSQL 17 isolado em loopback/porta 55483: banco neondb inteiramente fictício e operador neondb_owner NOLOGIN/CREATEROLE **sem superuser**. Executou o SQL UI exato, verificou contagens/booleanos e repetiu com operações positivas/negativas locais de API/Worker antes do rollback. Confirmou ausência dos três perfis, dono original do banco e nenhum dado fictício persistido. Guards de destino incorreto/perfil já existente também passaram. O helper removeu apenas seu fixture, e o servidor local foi parado.

**18 testes Python passaram**, incluindo a fronteira SQL puro/rollback/sem senha. `git diff --check` passou. Nenhum SQL deste incremento foi executado pelo agente contra Neon/produção; o ensaio no provedor será realizado separadamente pelo agente principal somente na cópia aprovada.
