# TLS de PostgreSQL — API e Worker

## Correção da issue #82

Conferido na [documentação primária do Npgsql](https://www.npgsql.org/doc/security.html): `Require` exige transporte cifrado, mas não oferece verificação de certificado/hostname; `VerifyFull` verifica ambos. A [API SslMode](https://www.npgsql.org/doc/api/Npgsql.SslMode.html) identifica os valores correspondentes. O helper anterior usava `Enum.TryParse` diretamente: `verify-full`/`verify-ca`, grafias usuais de URI libpq, eram ignoradas e podiam deixar o modo padrão `Prefer`.

`DatabaseUrl.ToNpgsql` agora reconhece explicitamente os modos `disable`, `allow`, `prefer`, `require`, `verify-ca` e `verify-full`, mais os nomes Npgsql `VerifyCA`/`VerifyFull`, sem diferenciar maiúsculas. `sslmode` URI desconhecido, numérico, vazio, ausente de valor ou repetido falha com mensagem genérica, sem input ou inner exception contendo credenciais. Outros parâmetros URI continuam fora do conversor, como antes; não é implementação completa de URI libpq.

Para host que termine exatamente em **`.neon.tech`**, com prefixo não vazio, o helper força **`SslMode.VerifyFull`**, inclusive se a configuração declarar Require, Prefer ou Disable. Reconhece caixa/trailing dot, URI, connection string Npgsql e hosts com porta em lista. Se uma lista contiver Neon, o modo VerifyFull vale para a conexão inteira. `neon.tech` sozinho e lookalikes como `ep.neon.tech.attacker.invalid`/`ep-neon.tech` não são classificados como endpoints Neon.

A API chama esse helper antes de compor EF/Npgsql. O Worker compila **o mesmo arquivo** por link em `RadarPlural.Worker.csproj`, sem implementação duplicada; os caminhos de coleta, pipeline e vídeo o utilizam. Não instala callbacks que aceitam certificados inválidos. Uma cadeia/hostname não confiável deve falhar na abertura da conexão; não existe fallback para Require/Prefer neste helper.

## Compatibilidade e limites

- Strings Npgsql válidas de localhost, Docker (`postgres`), redes internas e outros provedores retornam **literalmente iguais**, preservando bytes e política declarada. Não há exigência global nova de TLS para ambientes locais.
- URIs de outros provedores preservam o modo conhecido escolhido; formatos verify-ca/full agora funcionam. Ajustar typos/duplicatas será necessário porque não são mais silenciosamente ignorados. Connection strings Npgsql malformadas também recebem erro genérico no helper, antes da abertura.
- O matching Neon é política específica de domínio conhecido. Endpoints customizados/CNAMEs e outros provedores continuam exigindo configuração TLS própria. A mudança não decide privilégios, backups, autenticação do usuário ou proteção do key ring.
- O secret existente com `sslmode=require` não precisa ser editado para a política Neon: API/Worker o elevam em memória. Isso não altera o valor original mostrado pelo auditor read-only, que distingue URI de configuração efetiva do cliente.
- O auditor psql já conectou com verify-full/system na [execução 47183158740](https://github.com/Pemonition/Coreletter/actions/runs/47183158740). Essa evidência é do auditor. A execução da nova configuração **Npgsql em produção** precisa ser confirmada após integração/deploy; nenhum secret foi lido/alterado nesta entrega.

## Verificação

TDD RED: **15 falhas esperadas e 10 aprovados**, reproduzindo hyphen modes ignorados, downgrade Neon e configurações inválidas aceitas. GREEN: **25/25 testes aprovados, zero ignorados**, sem PostgreSQL/rede/credenciais reais, cobrindo parsing, domínio, preservação local e ausência de segredos nos erros. Build explícito do Worker passou com zero warnings/erros, confirmando compilação do helper compartilhado. Não houve modificação de configuração de produção, certificado real, nova credencial nem alteração de banco.
