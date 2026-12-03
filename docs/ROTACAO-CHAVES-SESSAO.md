# Rotação controlada de chaves de sessão

Ferramenta **exclusivamente de operador**, opt-in. Não existe endpoint HTTP, workflow de produção, agendamento nem execução automática. O deploy e a inicialização normal continuam sem rotacionar/revogar chaves.

## Critérios definidos antes do código

- Requer `--rotate-session-keys --acknowledge-session-logout` e certificado válido configurado. Sem confirmação/certificado, nenhuma alteração no repositório; comandos incompletos encerram com código 2 antes de migrações/bootstrap/HTTP.
- Snapshot de todas as chaves anteriores não revogadas, inclusive expiradas/futuras: essas também podem descriptografar payloads. Criar nova chave com ativação imediata e validade de 90 dias.
- Antes de qualquer revogação, confirmar que o novo registro foi persistido com `encryptedSecret` e sem `masterKey` em claro, reler a chave e verificar que o certificado consegue criar seu encryptor. Detectar alterações concorrentes visíveis no snapshot.
- Revogar cada chave anterior somente por `IKeyManager.RevokeKey`. Preservar registros antigos e revogações; nenhuma exclusão/reescrita de XML legado.
- Logs da CLI têm somente mensagens genéricas e contagens; não imprimir XML, IDs de chave, certificados, PFX, cookies ou credenciais. Logs internos de Data Protection/Entity Framework/Npgsql ficam suprimidos somente nesse modo para não expor detalhes do repositório, mesmo se a conexão tiver diagnóstico sensível ativado.

## Preparação obrigatória pelo operador

1. Confirmar autorização para encerrar as sessões e comunicar a janela. Rever [CHAVES-DATA-PROTECTION.md](CHAVES-DATA-PROTECTION.md), backup/restauração e disponibilidade das cópias dos certificados fora do banco. Guardar somente evidências sanitizadas.
2. Configurar o certificado válido em **todas** as réplicas e no processo operador, com acesso ao mesmo banco/key ring. Se já houver chaves cifradas por certificado anterior, manter a opção anterior para leitura.
3. Interromper/travar os processos que podem emitir cookies ou criar chaves durante a operação, impedir execução simultânea da CLI e planejar indisponibilidade. A comparação de snapshots detecta algumas corridas, mas **não é um lock distribuído nem transação atômica**. Não executar duas rotações em paralelo.
4. Ensaiar o percurso em ambiente descartável com credenciais/certificados de teste antes de usar o banco de produção. O processo operador precisa somente dos segredos existentes de conexão/certificado; não há novo secret do GitHub nem endpoint público.

## Comando explícito

Com os segredos já provisionados no ambiente do operador (não colar valores no terminal/chat/issue), e binário compatível com a versão implantada:

```powershell
# Compilar não altera banco nem certificado.
dotnet build backend/RadarPlural.Api -c Release -m:1 -nodeReuse:false
# Executar somente na janela aprovada, com escritores interrompidos.
dotnet backend/RadarPlural.Api/bin/Release/net10.0/RadarPlural.Api.dll --rotate-session-keys --acknowledge-session-logout
```

Na imagem de runtime existente, um processo único de operador pode usar:

```text
dotnet /app/RadarPlural.Api.dll --rotate-session-keys --acknowledge-session-logout
```

**Não definir esse comando como Start Command permanente do serviço web**: ele encerra após operar e não inicia HTTP. Não combinar com `--migrate-only`. O comando não cria tabelas, não provisiona admins e não inicia servidores. O esquema já precisa existir. A disponibilidade de shell/job de execução depende do plano de hospedagem; nenhum upgrade foi feito.

| Saída | Significado |
|---|---|
| `0` | Chave protegida persistida e anteriores revogadas; ainda falta reiniciar/conferir todas as réplicas |
| `2` | Flags incompletas/incompatíveis ou ausência de certificado; operação recusada |
| `1` | Operação não concluída; pode haver gravações parciais, exige inspeção do operador |

Certificado configurado inválido interrompe a inicialização com erro genérico, antes da operação. Não remover as opções de certificado para tentar contornar o erro.

## Depois do comando

- Reiniciar/reciclar **todas** as réplicas antes de reabrir o tráfego. Caches de key ring são independentes; instâncias aquecidas podem continuar aceitando/emitindo cookies com chaves antigas até atualizar. O sucesso da CLI sozinho não confirma logout global.
- Verificar que cookie anterior exige novo login, que um login novo funciona e que sua sessão permanece válida após outro reinício. Conferir todas as réplicas, não só um processo.
- Registrar versão, horário, contagens, sucesso/falha e evidências sem IDs/XML/segredos. Manter registros revogados e cópias de recuperação.
- Isso **não** recriptografa registros antigos, apaga backups nem torna não sensíveis os materiais legados em claro. O efeito é impedir o uso normal dessas chaves revogadas pela aplicação depois da atualização de todos os caches. Qualquer outro payload protegido pelas mesmas chaves também pode ser invalidado, não apenas cookies. Outras aplicações que compartilham o key ring também podem ser afetadas; confirmar o escopo antes.

## Falha no meio da operação

Não há rollback automático. Pode existir uma chave nova sem revogações, ou algumas chaves antigas revogadas e outras não. Manter a janela fechada, preservar linhas e certificados, inspecionar contagens/metadados com acesso controlado e resolver conectividade/permissão antes de repetir. Após inspeção, a repetição cria outra chave protegida e revoga as anteriores ainda não revogadas; ela não apaga histórico. A operação não deve ser repetida cegamente por automação.

## Testes e limites

Certificados, repositório XML e tickets de autenticação são fictícios e ficam em memória. Testes cobrem guardas sem alterações, persistência cifrada antes de revogar, preservação do XML legado, rejeição do cookie antigo após reinício, aceitação de cookie novo após outro reinício, ausência de revogação se a persistência não for confirmada, chaves expiradas/futuras e falha parcial seguida de repetição controlada.

```powershell
dotnet test backend/RadarPlural.Tests --filter FullyQualifiedName~SessionKeyRotationTests -m:1 -nodeReuse:false
```

Validação local: 14 testes de certificado/rotação aprovados, zero ignorados; três invocações de guarda da CLI (sem confirmação, confirmação sem modo e combinação com migração) recusadas com código 2, antes de acesso ao banco. Nenhuma rotação/certificado/conexão de produção foi executada por esta entrega. Testes em memória não certificam que o operador atualizou todas as réplicas reais.

Fontes primárias verificadas em 2026-12-03: [gerenciamento, revogação e caches por processo (.NET 10)](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/implementation/key-management?view=aspnetcore-10.0), [IKeyManager](https://learn.microsoft.com/en-us/dotnet/api/microsoft.aspnetcore.dataprotection.keymanagement.ikeymanager?view=aspnetcore-10.0), [IKey.CreateEncryptor](https://learn.microsoft.com/en-us/dotnet/api/microsoft.aspnetcore.dataprotection.keymanagement.ikey?view=aspnetcore-10.0).
