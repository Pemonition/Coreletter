# Aceitação da issue 67

## Critérios antes deste incremento

- Contas fictícias Free e Plus preparadas pela API, sem senha no Git ou redução da regra de cadastro.
- A alteração para Plus exige sessão administrativa válida e é verificada por `/me/usage`.
- Uma falha de autenticação administrativa interrompe o script antes de criar contas.
- A interface informa quota real, uso do mês, simulação da comparação e ausência de cobrança.
- Temas pagos aparecem em uma seção opcional para usuários Free, sem esconder modos e acessibilidade gratuitos.
- Carregamento preserva cartões e respeita redução de movimento; cartões de planos não usam raio de botão.

## Validação manual da equipe

Testar celular e desktop nos quatro temas, claro/escuro; alternar filtros rapidamente; conferir cartões Streaming, login e interesses; entrar nas duas contas, conferir plano/quota e restrições. A conta Free não deve selecionar tema Plus. Comparações dependem da quota autorizada no servidor.

Contas reais de demonstração só estão prontas quando o operador executa o script contra a instância escolhida e confirma os dois planos. Não há credencial publicada. Não declarar a issue inteira concluída apenas por haver código ou testes verdes.

## Preparar as duas contas

Com a API e o banco local prontos, use uma conta administrativa já provisionada. O script não promove administradores, não contorna autorização e não altera senha de conta existente.

```powershell
$env:DEMO_ADMIN_EMAIL = Read-Host 'E-mail administrativo'
$env:DEMO_ADMIN_PASSWORD = Read-Host 'Senha administrativa' -MaskInput
$env:DEMO_FREE_PASSWORD = Read-Host 'Senha fictícia Free (mínimo 10 caracteres)' -MaskInput
$env:DEMO_PLUS_PASSWORD = Read-Host 'Senha fictícia Plus (mínimo 10 caracteres)' -MaskInput
try {
    pwsh -File scripts/Prepare-DemoPlans.ps1 -BaseUrl http://localhost:5080
} finally {
    Remove-Item Env:DEMO_ADMIN_PASSWORD, Env:DEMO_FREE_PASSWORD, Env:DEMO_PLUS_PASSWORD -ErrorAction SilentlyContinue
}
```

As contas são `free.demo@example.invalid` e `plus.demo@example.invalid`. Para repetir, informe as mesmas senhas. O comando confirma plano, quota e uso pela API. Contra uma instância compartilhada, confira o destino HTTPS e coordene com o tech lead antes de executar; a preparação pode ficar parcial se uma operação falhar. Nenhuma senha é escrita no repositório ou impressa pelo script.

## Evidências deste incremento

Quatro testes Node e build Angular de desenvolvimento passaram. O script foi executado contra API HTTP local fictícia em três cenários: criação e confirmação dos planos, reexecução sem duplicar contas e rejeição de não administrador antes de criar contas. Isto valida o cliente PowerShell, não comprova provisionamento no Render nem substitui teste PostgreSQL real.
