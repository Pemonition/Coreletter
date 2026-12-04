# Auditoria de contas e banco — issue #82

Complemento de transporte: [TLS-POSTGRESQL.md](TLS-POSTGRESQL.md) registra correção do parsing de `verify-full`/`verify-ca` e política VerifyFull específica de endpoints Neon compartilhada por API/Worker. É hardening de código; não confundir com prova de configuração Npgsql já executada em produção.

Atualização operacional: a execução somente leitura de 2026-12-03 confirmou achados no destino do secret Worker. Evidência, interpretação do TLS/proxy, matriz de papéis e pendências para encerramento em [SEGURANCA-EVIDENCIAS-E-REMEDIACAO-2026-12-03.md](SEGURANCA-EVIDENCIAS-E-REMEDIACAO-2026-12-03.md). A auditoria de código abaixo é o registro do escopo original; não confundir itens originalmente não verificados com remediação concluída.

Escopo: revisão estática do código da main `cb9e3ef`, com testes locais em PostgreSQL descartável. Sem leitura de `.env`, segredos de CI/hospedagem, dados de clientes ou banco de produção. Esta entrega não encerra os critérios operacionais da issue #82.

## Critério definido antes da implementação

Novas senhas devem usar Identity V3 com custo explícito; login válido de hash legado deve atualizá-lo antes de emitir a sessão; senha incorreta não deve alterar o banco. Atividade não deve prolongar indefinidamente a validade de oito horas do ticket.

## Correções deste incremento

- `AuthenticationSecurity.cs`: Identity V3, PBKDF2-HMAC-SHA512, salt aleatório por senha, 210.000 iterações explicitamente configuradas. É o custo escolhido para este incremento; não representa certificação nem dispensa medir latência/capacidade antes de tráfego real.
- `Program.cs`: trata `SuccessRehashNeeded`, persiste o novo hash somente após autenticação válida. Hashes legados continuam aceitos sem redefinição forçada de senha. A migração ocorre no próximo login válido, nunca a partir do hash sozinho.
- Ticket de autenticação expira oito horas após emissão, com `SlidingExpiration=false`; pedidos frequentes não renovam esse prazo. Login novamente autenticado emite novo ticket. Não há token JWT nem refresh token.

## Camadas observadas e limites

| Área | Evidência no repositório | Limite / ação pendente |
|---|---|---|
| Credenciais | `PasswordHasher<Member>`; hash salgado, nenhuma senha em texto no modelo. Cadastro exige 10–128 caracteres. DTO de usuário não inclui hash. | Não há confirmação de e-mail, recuperação de senha, lista de senhas comprometidas ou MFA. Elevar política exige desenho próprio e revisão de UX. |
| Cookies | `HttpOnly`, `SameSite=Strict`, `Secure=Always` fora de Development; sessão protegida por ASP.NET Data Protection. | Logout remove cookie do navegador; não revoga cópia roubada. Não há registro de sessões/security stamp para revogação individual imediata. |
| Autorização | Identidade obtida do cookie; propriedade/isolamento decididos na API. `Admin.cs` reconsulta `IsAdmin`; plano/quota são consultados no servidor. | Na base auditada, endpoints antigos de moderação confiam no papel do cookie: rebaixamento pode levar até a expiração para valer ali. Correção coordenada com o incremento #79; este relatório não afirma que já foi aplicada. |
| CSRF/origem | Mutações com `Origin` inválido ou autoridade diferente de `Host` recebem 403; sem CORS; cookie Strict. | Ausência de `Origin` é aceita para clientes não browser; checagem atual compara autoridade, não esquema. Não é antiforgery token. Preservar frontend/API na mesma origem, HTTPS e proxy confiável. Não habilitar CORS com credenciais sem rever o modelo. |
| Tentativas de login | Cadastro/login têm rate limit por IP, padrão 60 pedidos/minuto por réplica. | Não há bloqueio/MFA por conta; várias réplicas multiplicam o limite. Revisar distribuição do limite e ataques distribuídos antes de uso real. |
| SQL injection | EF Core LINQ/`FromSqlInterpolated`/`ExecuteSqlInterpolatedAsync`; adaptadores Npgsql usam parâmetros `$1...`. Identificadores dinâmicos de infraestrutura são controlados internamente. | Revisão estática dos caminhos atuais; não é pentest nem prova para futuras consultas. Nunca concatenar entrada de usuário em SQL. |
| Transporte | Cookie Secure em produção; blueprint habilita forwarded headers. `DatabaseUrl` aceita `sslmode`. | Não foi verificado HTTPS/TLS do serviço ou TLS da conexão real PostgreSQL. Configurar modo de TLS com validação de certificado/hostname conforme o provedor; auditar cadeia do proxy e origens confiáveis. Não tomar comentários do blueprint como prova do ambiente atual. |
| Dados em repouso | E-mail, nome, conteúdo e hash ficam no PostgreSQL; Data Protection keys persistem no mesmo banco. | Não há criptografia de campos nem proteção externa configurada para as chaves persistidas. Backup/acesso completo ao banco pode expor chaves capazes de proteger tickets. Cifrar disco/backup no provedor e proteger chaves com mecanismo externo exige configuração operacional; não foi habilitado nesta entrega. |
| Configuração/logs | `.env`/variantes e appsettings local ignorados; configuração por ambiente; bootstrap registra quantidades, não e-mails. Não foi encontrado `EnableSensitiveDataLogging`. | `.gitignore` não prova ausência histórica de segredos. Não foram lidos valores reais nem executada auditoria histórica de credenciais. Rever acesso aos secrets e evitar connection strings, senhas, cookies e corpos de login em logs/APM. |
| Banco/backup | Migrações versionadas; infraestrutura suporta separar migração de execução (`Database__MigrateOnStartup=false`). | Grants, usuário efetivo, rede/IP allowlist, expiração/retenção, cifragem e restauração de backup de produção não foram verificados. Não usar o usuário superuser dos testes como modelo de produção. |

## Checklist operacional para Hugo

1. No provedor atual, verificar TLS/certificado e criptografia de armazenamento/backup; guardar evidência sem copiar connection strings para Git.
2. Separar papel de migração (DDL) e papel de API/Worker com os menores grants necessários; verificar isolamento de rede, acesso ao banco e rotação das credenciais. Planejar também acesso mínimo a `DataProtectionKeys`.
3. Definir retenção, frequência, responsável, RPO/RTO e executar restauração em banco separado descartável. Conferir integridade e fluxo da aplicação restaurada; nunca testar restaurando sobre produção.
4. Escolher proteção externa e rotação do key ring de Data Protection, considerando múltiplas réplicas e restauração. Não excluir chaves antigas sem plano para sessões existentes.
5. Revisar conta bootstrap: quem estiver configurado é promovido novamente a cada reinício. Remover da configuração um administrador revogado. Auditar o incremento #79 antes de declarar revogação de moderação corrigida.

Nenhum item acima foi executado no ambiente real. Não há garantia de backup/restauração ou criptografia em repouso a partir de testes locais.

## Verificação reproduzível

Usar exclusivamente PostgreSQL descartável: a fixture cria e apaga bancos temporários. Definir `INTEGRATION_DATABASE_URL` para esse servidor e executar `dotnet test backend/RadarPlural.slnx`. Não apontar essa variável ao banco da demonstração/produção.

TDD: três testes inicialmente falharam (custo esperado, configuração da sessão e hash legado inalterado após login). O teste HTTP também verifica senha incorreta sem alteração, ausência de hash na resposta e sessão autenticada após a atualização. O teste de expiração confere a configuração, sem simular passagem de oito horas em HTTP.

Resultado local: **301 testes aprovados, zero falhas/ignorados**, .NET SDK 10.0.302 e PostgreSQL 17 em cluster isolado na interface loopback, sem Docker. `git diff --check` aprovado. Não foram executados frontend, pentest, load test ou verificação da configuração de produção nesta entrega. A primeira tentativa de build concorrente atingiu um arquivo de cache bloqueado; a execução sequencial final acima concluiu com sucesso.
