# Proteção do key ring por certificado

Issue #82, incremento opcional. **Código disponível não significa certificado provisionado ou proteção ativa em produção.** O XML das chaves do cookie continua no PostgreSQL. Sem configuração, a API mantém o comportamento atual e registra aviso explícito de ausência de criptografia por certificado. Não há alteração de senhas de usuários, cookies, papéis, banco ou infraestrutura neste incremento.

## Critérios definidos antes da implementação

- Sem certificado: manter compatibilidade, com aviso de que persistência no banco não cifra o material do key ring.
- Configuração parcial/inválida, certificado expirado/futuro, não RSA >= 2048 ou sem chave privada: interromper a inicialização com mensagem genérica sem valor secreto nem erro interno do loader. Se KeyUsage existir, deve permitir KeyEncipherment.
- Carregar PFX apenas em memória com `X509CertificateLoader.LoadPkcs12` e `EphemeralKeySet`; nenhuma chave real ou arquivo de certificado é criado pelo aplicativo.
- Certificado anterior opcional para ler chaves já cifradas durante rotação. Certificados são liberados ao encerrar a aplicação.
- Não reescrever chaves legadas, criar/revogar chaves ou encerrar sessões automaticamente.

## Configuração explícita no Render

O operador provisiona o certificado RSA e guarda uma cópia de recuperação **fora do banco de aplicação**, em armazenamento de segredos com acesso restrito. Não usar o certificado/chave TLS público do serviço, não enviar chaves no chat e não colocar PFX/base64/senha em Git, issue ou logs. Base64 é codificação, não criptografia.

| Chave de ambiente no serviço web | Conteúdo |
|---|---|
| `DataProtection__CertificateBase64` | PFX/PKCS#12 base64 com chave privada RSA, atual e válido |
| `DataProtection__CertificatePassword` | Senha do PFX, quando houver; omitir se o PFX não exigir senha |
| `DataProtection__PreviousCertificateBase64` | Opcional: PFX anterior para descriptografar entradas antigas já cifradas |
| `DataProtection__PreviousCertificatePassword` | Opcional: senha do PFX anterior, quando houver |

Usar os campos secretos do Render; aplicar igualmente a todas as réplicas que leem o mesmo key ring e manter `SetApplicationName("coreletter")`. Nunca definir placeholders/vazios: se a opção não será ativada, **remover as quatro chaves de configuração**, em vez de deixá-las vazias. Valores parciais ou inválidos falham fechados, sem retornar silenciosamente ao XML em claro. O PFX codificado é limitado a 128 KiB. Atual e anterior precisam estar dentro da validade na inicialização; planejar rotação antes da expiração.

## Ativação, legado e rotação exigem operação controlada

1. Ensaiar em ambiente isolado com banco/certificados de teste e backup/restauração aprovados. Verificar sessão antes/depois de reinício e rollback, sem copiar credenciais reais.
2. Provisionar o certificado e as variáveis com o operador autorizado. Conferir o log genérico de configuração ativa, sem imprimir PFX/senha/XML. A ativação protege **somente entradas novas** do key ring. O log não certifica que todas as entradas do banco estão protegidas.
3. Identificar as entradas legadas em claro por inspeção de metadados/estrutura sob acesso administrativo, sem publicar material criptográfico. **`ProtectKeysWithCertificate` não reenvolve XML legado em claro.** Chaves legadas, cópias e backups já existentes continuam sensíveis mesmo após a ativação.
4. Planejar com o operador a criação de nova chave e a revogação das antigas, com backup, ensaio e janela comunicada: revogar a chave que protege cookies invalida as sessões correspondentes e pode exigir novo login. Existe uma CLI explícita de operador em [ROTACAO-CHAVES-SESSAO.md](ROTACAO-CHAVES-SESSAO.md); ela só executa com flags de operação e confirmação de logout, nunca automaticamente. Não apagar registros ou histórico para simular proteção.
5. Na próxima rotação, definir o novo certificado como atual e manter o anterior nas opções de leitura. Ensaiar leitura de sessão antiga, emissão nova, reinício e rollback antes de retirar qualquer certificado. Não remover o anterior enquanto alguma chave necessária depender dele; uma segunda rotação deve primeiro resolver dependências mais antigas, pois esta configuração suporta um anterior.
6. Armazenar e testar recuperação do certificado/PFX separado do backup do banco. Sem a chave privada correspondente, chaves cifradas podem ficar irrecuperáveis. Proteger também permissões do banco: criptografar XML não impede um invasor com escrita de inserir chaves.

Não há certificado real, ativação, recriptografia de legado, limpeza de backups, revogação ou logout realizado nesta PR. TLS do PostgreSQL, privilégios e restauração de backups continuam verificações operacionais independentes da #82.

## Testes

Os testes geram certificados autoassinados efêmeros **somente em memória** e usam `IXmlRepository` em memória. Cobrem ausência de configuração, base64/PFX inválido sem vazamento, ausência de chave privada, validade, senha incorreta, algoritmo não suportado e configuração parcial. O percurso criptográfico confirma XML com `encryptedSecret`, ausência de `masterKey` em claro, leitura após reiniciar provider e leitura após rotação com o certificado anterior. Sem o anterior, a sessão antiga não é descriptografável.

```powershell
dotnet test backend/RadarPlural.Tests --filter FullyQualifiedName~DataProtectionCertificateTests -m:1 -nodeReuse:false
```

Esses testes não provam que produção usa o certificado nem que o legado foi protegido.

## Fontes primárias verificadas em 2026-12-03

- [Configuração Data Protection .NET 10 — ProtectKeysWithCertificate e UnprotectKeysWithAnyCertificate](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/configuration/overview?view=aspnetcore-10.0).
- [Criptografia do key ring em repouso — persistência explícita exige mecanismo explícito](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/implementation/key-encryption-at-rest?view=aspnetcore-10.0).
- [X509CertificateLoader.LoadPkcs12 .NET 10](https://learn.microsoft.com/en-us/dotnet/api/system.security.cryptography.x509certificates.x509certificateloader.loadpkcs12?view=net-10.0).
