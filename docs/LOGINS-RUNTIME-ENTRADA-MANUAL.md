# Logins runtime — entrada privada pelo operador

Pré-condição comunicada pelo agente principal: o ensaio na cópia passou com rollback e a variante de produção revisada já criou os três perfis NOLOGIN e transferiu as 14 tabelas de aplicação para o owner, preservando o dono do banco. Isso **não criou logins/senhas nem alterou secrets da API/Worker**.

Arquivo: `scripts/security-remediation/create-runtime-logins.operator.sql`. É SQL puro e inicializa somente `coreletter_api_app` e `coreletter_worker_app`, cada um herdando seu perfil runtime. Não altera ownership, perfis, conexões do Render/GitHub ou logins existentes. Os perfis devem existir sem flags elevadas/memberships; aliases existentes fazem a operação falhar sem reset de senha.

## Entrada que somente Hugo pode fazer

1. Conferir branch/banco de produção aprovados e operador `neondb_owner`; revisar o arquivo ainda com placeholders. Preferir cliente privado com histórico/logging desativado. **Neon SQL Editor, histórico do cliente ou logs do provedor podem reter o SQL com senha em texto**, mesmo se a consulta atual for limpa; limpar o editor não comprova remoção de todas as cópias. Se usar o editor, avaliar esse limite e limpar consulta/histórico disponível antes de devolver controle ao agente. Nunca mostrar esses valores em chat, screenshots, ferramentas ou Git.
2. Em takeover/manual, usar cópia operacional privada/editor, **mantendo o arquivo versionado com placeholders**. Substituir somente as duas declarações `api_password` e `worker_password`, com duas senhas novas diferentes de gerenciador seguro: 32–128 caracteres aleatórios de A–Z/a–z/0–9. Não alterar a constante `placeholder`, os guards ou os grants. O SQL valida formato/diferença, não consegue provar aleatoriedade/entropia.
3. Executar o arquivo inteiro. Placeholders intactos/parciais, senhas iguais/fracas e destino/perfis incorretos falham antes de criar credenciais. O handler devolve erro genérico para não propagar diagnóstico dinâmico com literals de senha. Em caso de erro, executar ROLLBACK; não remover guard nem resetar login existente para repetir.
4. Após sucesso, conferir somente o resumo: dois logins não privilegiados, duas memberships corretas com INHERIT true/SET false/ADMIN false, zero objetos próprios, memberships de owner false e leituras de Members/keys pelo Worker false. Nenhuma senha/hash é retornada.
5. Guardar senhas privadamente e entrar manualmente as conexões separadas nos secret stores aprovados. Não entregá-las ao agente. Só alterar API/Worker depois de plano de migração separado, `Database__MigrateOnStartup=false` na API runtime e testes de conexão/fluxos; a criação dos logins não faz cutover nem prova autenticação Npgsql real.

A [documentação primária do Neon](https://neon.com/docs/manage/roles) distingue papéis SQL restritos dos papéis administrativos do Console/API. Não usar criação padrão no Console/API como atalho para esses aliases mínimos. A inicialização SQL recebe a senha privada pelo operador; não depende de `reset_password` para perfis NOLOGIN/sem senha, de hashes pré-calculados ou de `\password` psql. Nenhuma senha real foi gerada ou inserida por este incremento.

## Validação local

`check_runtime_logins.py` passou em PostgreSQL 17 isolado, com operador fictício neondb_owner sem superuser e perfis/tabelas fictícios. O template exato foi exercitado com duas senhas **fixas, públicas e exclusivamente de fixture**, sem gerar senhas operacionais. Casos inalterado/parcial/igual/curto/destino incorreto deixaram zero aliases; caso válido criou os dois com atributos/memberships esperados. Escritas necessárias API/Worker foram permitidas; Worker não leu Members/keys; SET ROLE para owner e para perfil com SET false foi negado. Aliases existentes não foram resetados. Fixture removido e PostgreSQL local parado.

**19 testes Python passaram**; `git diff --check` passou. Não houve execução deste template em Neon/produção, senha operacional, novo login de produção ou alteração de secret por este agente. O próximo passo exige entrada manual de Hugo, não uma aprovação de placeholders seguida de execução automática pelo agente.
