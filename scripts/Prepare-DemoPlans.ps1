# Creates fictional Free/Plus accounts through the API. Never prints passwords.
param(
    [string]$BaseUrl = 'http://localhost:5080',
    [string]$AdminEmail = $env:DEMO_ADMIN_EMAIL,
    [string]$AdminPassword = $env:DEMO_ADMIN_PASSWORD,
    [string]$FreePassword = $env:DEMO_FREE_PASSWORD,
    [string]$PlusPassword = $env:DEMO_PLUS_PASSWORD
)
$ErrorActionPreference = 'Stop'
$BaseUrl = $BaseUrl.TrimEnd('/')
$target = $null
if (-not [Uri]::TryCreate($BaseUrl, [UriKind]::Absolute, [ref]$target) -or
    ($target.Scheme -ne 'https' -and -not ($target.Scheme -eq 'http' -and $target.IsLoopback)) -or
    $target.UserInfo -or $target.Query -or $target.Fragment) {
    throw 'Use HTTPS, ou HTTP somente no localhost, sem credenciais ou parâmetros na URL.'
}
if (-not $AdminEmail -or -not $AdminPassword) { throw 'Informe uma conta administrativa existente nas variáveis DEMO_ADMIN_EMAIL e DEMO_ADMIN_PASSWORD.' }
foreach ($password in @($FreePassword, $PlusPassword)) {
    if (-not $password -or $password.Length -lt 10 -or $password.Length -gt 128) {
        throw 'Defina DEMO_FREE_PASSWORD e DEMO_PLUS_PASSWORD com 10 a 128 caracteres fictícios.'
    }
}
function Call-Api($Method, $Path, $Session, $Body = $null) {
    $options = @{ Uri = "$BaseUrl/api$Path"; Method = $Method; WebSession = $Session; SkipHttpErrorCheck = $true; MaximumRedirection = 0 }
    if ($null -ne $Body) { $options.ContentType = 'application/json; charset=utf-8'; $options.Body = [Text.Encoding]::UTF8.GetBytes(($Body | ConvertTo-Json)) }
    Invoke-WebRequest @options
}
function Require-Status($Response, $Expected, $Operation) {
    if ([int]$Response.StatusCode -ne $Expected) { throw "$Operation falhou (HTTP $($Response.StatusCode)). Nenhuma senha será exibida; verifique o acesso e repita." }
}
$admin = [Microsoft.PowerShell.Commands.WebRequestSession]::new()
Require-Status (Call-Api POST '/auth/login' $admin @{ email=$AdminEmail; password=$AdminPassword }) 200 'Login administrativo'
$identity = Call-Api GET '/auth/me' $admin
Require-Status $identity 200 'Identidade administrativa'
if (-not ($identity.Content | ConvertFrom-Json).isAdmin) { throw 'A conta informada não é administrativa. Nenhuma conta de demonstração foi criada.' }

foreach ($account in @(
    @{ Email='free.demo@example.invalid'; Name='Free Demo'; Password=$FreePassword; Plan='free' },
    @{ Email='plus.demo@example.invalid'; Name='Plus Demo'; Password=$PlusPassword; Plan='plus' }
)) {
    $session = [Microsoft.PowerShell.Commands.WebRequestSession]::new()
    $response = Call-Api POST '/auth/register' $session @{ email=$account.Email; password=$account.Password; displayName=$account.Name }
    if ([int]$response.StatusCode -eq 400) {
        $response = Call-Api POST '/auth/login' $session @{ email=$account.Email; password=$account.Password }
    }
    Require-Status $response 200 "Preparar $($account.Plan)"
    $user = $response.Content | ConvertFrom-Json
    if (-not $user.id) { throw 'A API não retornou o identificador da conta.' }
    Require-Status (Call-Api PUT "/admin/members/$($user.id)/plan" $admin @{ planId=$account.Plan }) 204 'Definir plano'
    $usage = Call-Api GET '/me/usage' $session
    Require-Status $usage 200 'Conferir plano'
    $actual = $usage.Content | ConvertFrom-Json
    if ($actual.planId -ne $account.Plan) { throw 'A API não confirmou o plano solicitado.' }
    Write-Host "OK: $($account.Email) — plano $($actual.planId), quota $($actual.quota), uso $($actual.used)."
}
Write-Host 'Compartilhe as senhas separadamente com a equipe. Não versione credenciais nem use contas pessoais.'
