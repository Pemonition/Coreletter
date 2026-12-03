# Popula contas fictícias, publicações e 1 denúncia via API (nunca por INSERT SQL).
# Uso (Linux e Windows com pwsh):
#   $env:DEMO_PASSWORD = '<senha-ficticia-com-10-ou-mais-caracteres>'
#   pwsh -File scripts/Seed-Demo-Contas.ps1
#   pwsh -File scripts/Seed-Demo-Contas.ps1 -BaseUrl http://localhost:5080 -DemoPassword '<senha-ficticia>'
param(
    [string]$BaseUrl = 'http://localhost:5080',
    [string]$DemoPassword = $env:DEMO_PASSWORD
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$BaseUrl = $BaseUrl.TrimEnd('/')

$uri = $null
if (-not [Uri]::TryCreate($BaseUrl, [UriKind]::Absolute, [ref]$uri) -or $uri.Scheme -notin @('http', 'https')) {
    throw "BaseUrl inválida: '$BaseUrl'. Informe uma URL http:// ou https:// (ex.: http://localhost:5080)."
}

if ([string]::IsNullOrWhiteSpace($DemoPassword)) {
    throw 'Senha de demonstração ausente. Defina a variável de ambiente DEMO_PASSWORD ou passe -DemoPassword (10 a 128 caracteres; use apenas senha fictícia).'
}
if ($DemoPassword.Length -lt 10 -or $DemoPassword.Length -gt 128) {
    throw "A senha de demonstração precisa ter entre 10 e 128 caracteres (regra de POST /api/auth/register). Recebido: $($DemoPassword.Length)."
}

function Request([string]$Method, [string]$Path, $Session, $Body = $null, [hashtable]$Headers = @{}) {
    $argsMap = @{
        Uri                = "$BaseUrl/api$Path"
        Method             = $Method
        WebSession         = $Session
        SkipHttpErrorCheck = $true
        Headers            = $Headers
    }
    if ($null -ne $Body) {
        $json = $Body | ConvertTo-Json -Depth 5
        $argsMap.Body = [System.Text.Encoding]::UTF8.GetBytes($json)
        $argsMap.ContentType = 'application/json; charset=utf-8'
    }
    Invoke-WebRequest @argsMap
}

function Json($Response) {
    if ([string]::IsNullOrWhiteSpace($Response.Content)) { return $null }
    $Response.Content | ConvertFrom-Json
}

function Expect($Response, [int]$Status, [string]$Name) {
    if ([int]$Response.StatusCode -ne $Status) {
        throw "$Name : esperado $Status, recebido $($Response.StatusCode). $($Response.Content)"
    }
    Write-Host "OK: $Name"
}

function Ensure-Account([string]$RoleLabel, [string]$Email, [string]$DisplayName, $Session) {
    $register = Request POST '/auth/register' $Session @{
        email       = $Email
        password    = $DemoPassword
        displayName = $DisplayName
    }
    if ([int]$register.StatusCode -eq 200) {
        $user = Json $register
        Write-Host "OK: Conta $RoleLabel cadastrada via API ($Email)"
        return $user
    }

    if ([int]$register.StatusCode -eq 400) {
        $login = Request POST '/auth/login' $Session @{
            email    = $Email
            password = $DemoPassword
        }
        if ([int]$login.StatusCode -eq 200) {
            $user = Json $login
            Write-Host "OK: Conta $RoleLabel já existia; sessão autenticada ($Email)"
            return $user
        }
        throw "Conta $RoleLabel ($Email) já existe, mas falhou ao autenticar com a senha informada (HTTP $($login.StatusCode)). Use uma base coreletter_demo limpa ou a mesma senha."
    }

    throw "Falha ao cadastrar conta $RoleLabel ($Email): HTTP $($register.StatusCode). $($register.Content)"
}

# 1. Confirma se a API está pronta e conectada ao banco.
$probeSession = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Expect (Request GET '/health/ready' $probeSession) 200 "API pronta em $BaseUrl"

# 2. Cadastra 1 leitor, 1 moderador e 1 administrador exclusivamente via POST /api/auth/register.
$readerSession = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$moderatorSession = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$adminSession = New-Object Microsoft.PowerShell.Commands.WebRequestSession

$accounts = @(
    @{ Role = 'leitor';        Email = 'leitor.demo@example.invalid';    Name = 'Marina Vale (Leitora Demo)';     Session = $readerSession }
    @{ Role = 'moderador';     Email = 'moderador.demo@example.invalid'; Name = 'Rafael Costa (Moderador Demo)';  Session = $moderatorSession }
    @{ Role = 'administrador'; Email = 'admin.demo@example.invalid';     Name = 'Helena Duarte (Admin Demo)';     Session = $adminSession }
)

$registered = @{}
foreach ($acc in $accounts) {
    $registered[$acc.Role] = Ensure-Account $acc.Role $acc.Email $acc.Name $acc.Session
}

# 3. Cria 3 publicações fictícias (notícia, podcast e música), evitando duplicar em reexecuções.
$existingPosts = @()
foreach ($demoSession in @($readerSession, $moderatorSession, $adminSession)) {
    $existingResponse = Request GET '/posts/mine?page=1&pageSize=50' $demoSession
    Expect $existingResponse 200 'Consultar submissoes do autor (inclui pendentes)'
    $existingPosts += @((Json $existingResponse).items)
}

$demoPosts = @(
    @{
        Session = $readerSession
        Label   = 'notícia (article)'
        Payload = @{
            url     = 'https://diario-horizonte.example.invalid/artigos/sensores-abertos-demo'
            title   = 'Guia fictício: arquiteturas abertas para sensores ambientais'
            topic   = 'Tecnologia e IA'
            type    = 'article'
            comment = 'Resumo fictício para a demonstração: compara consumo de energia e manutenção em campo.'
        }
    }
    @{
        Session = $moderatorSession
        Label   = 'podcast'
        Payload = @{
            url     = 'https://radio-pulsar.example.invalid/podcasts/modelos-compactos-ep14'
            title   = 'Episódio fictício: modelos compactos em hardware modesto'
            topic   = 'Inteligência artificial'
            type    = 'podcast'
            comment = 'Conversa fictícia sobre limites de avaliação local, latência e transparência.'
        }
    }
    @{
        Session = $readerSession
        Label   = 'música (music)'
        Payload = @{
            url     = 'https://estudio-nebula.example.invalid/faixas/sintese-modular-demo'
            title   = 'Faixa fictícia: síntese modular inspirada em radiotelescópios'
            topic   = 'Curiosidades'
            type    = 'music'
            comment = 'Referência fictícia usada para testar formato música e fluxo de denúncia/moderação.'
        }
    }
)

$createdPosts = @()
$createdFlags = @()
foreach ($item in $demoPosts) {
    $match = $existingPosts | Where-Object { $_.url -eq $item.Payload.url } | Select-Object -First 1
    if ($null -ne $match) {
        Write-Host "OK: Publicação $($item.Label) já existe ($($match.id))"
        $createdPosts += $match
        $createdFlags += $false
        continue
    }
    $res = Request POST '/posts' $item.Session $item.Payload
    Expect $res 201 "Criar publicação fictícia ($($item.Label))"
    $createdPosts += (Json $res)
    $createdFlags += $true
}

# A demonstracao respeita a mesma aprovacao explicita do produto.
$adminUser = Json (Request GET '/auth/me' $adminSession)
if ($adminUser.isAdmin -ne $true) {
    Write-Host 'Submissoes criadas como pendentes. Promova a conta administrativa via BootstrapAdminEmail, reinicie a API e execute novamente para revisar os exemplos.'
    return
}
foreach ($demoPost in $createdPosts) {
    if ($demoPost.moderationStatus -eq 'approved') { continue }
    Expect (Request PUT "/moderation/submissions/$($demoPost.id)/decision" $adminSession @{decision='approved'}) 204 'Administrador aprova exemplo ficticio'
}

# 4. Salva 1 publicação para demonstrar a aba "Itens salvos" e envia 1 denúncia para a fila de moderação.
$savedTarget = $createdPosts[0]
Expect (Request PUT "/posts/$($savedTarget.id)/save" $moderatorSession) 204 'Salvar publicação na coleção do moderador'

$reportTarget = $createdPosts[2]
$reportTargetCreated = $createdFlags[2]
$adminUser = $registered['administrador']
$shouldReport = $reportTargetCreated
if (-not $shouldReport -and $adminUser.isAdmin -eq $true) {
    $existingReportsRes = Request GET '/moderation/reports' $adminSession
    Expect $existingReportsRes 200 'Consultar fila de moderação existente'
    $existingForTarget = @((Json $existingReportsRes) | Where-Object { $_.postId -eq $reportTarget.id })
    $shouldReport = ($existingForTarget.Count -eq 0)
}
if ($shouldReport) {
    Expect (Request POST "/posts/$($reportTarget.id)/reports" $moderatorSession @{
        reason = 'Link fictício fora do recorte principal de tecnologia e IA (enviado para demonstrar a fila de moderação).'
    }) 204 'Criar denúncia fictícia para a fila de moderação'
} else {
    Write-Host "OK: Denúncia já registrada para a publicação $($reportTarget.id) (sem duplicar em reexecução)"
}

# 5. Explica como os papéis de admin/moderação funcionam na API atual.
Write-Host ''
Write-Host 'Resumo da demonstração (dados 100% fictícios):'
Write-Host '  - Leitor:        leitor.demo@example.invalid'
Write-Host '  - Moderador:     moderador.demo@example.invalid'
Write-Host '  - Administrador: admin.demo@example.invalid'
Write-Host "  - Publicações:   $($createdPosts.Count) (article, podcast e music)"
Write-Host "  - Denúncia:      associada à publicação $($reportTarget.id)"
Write-Host ''

if ($adminUser.isAdmin -eq $true) {
    $reportsRes = Request GET '/moderation/reports' $adminSession
    Expect $reportsRes 200 'Administrador consulta a fila de moderação'
    $reports = @(Json $reportsRes)
    Write-Host "OK: Fila de moderação ativa com $($reports.Count) denúncia(s) visível(is) para admin.demo@example.invalid."
} else {
    Write-Host 'PRÓXIMO PASSO PARA PAPEL DE ADMIN/MODERAÇÃO:'
    Write-Host '  A API atual possui um único papel privilegiado ("admin", via IsAdmin), que libera'
    Write-Host '  a fila de moderação (/api/moderation/*) e a troca de planos (/api/admin/*).'
    Write-Host '  A promoção ocorre apenas na inicialização da API via BootstrapAdminEmail (1 e-mail por vez).'
    Write-Host ''
    Write-Host '  Reinicie a API com:'
    Write-Host '    $env:BootstrapAdminEmail = "admin.demo@example.invalid"'
    Write-Host '  (ou aponte para "moderador.demo@example.invalid" se quiser usar a conta moderadora na fila).'
    Write-Host '  Ao subir, a API promove essa conta para isAdmin=true e plano Plus (60 comparações/mês).'
}
