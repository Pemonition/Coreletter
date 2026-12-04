using System.Security.Claims;

using Microsoft.AspNetCore.Authentication;

using Microsoft.AspNetCore.Authentication.Cookies;

using Microsoft.AspNetCore.DataProtection;

using Microsoft.AspNetCore.Identity;

using Microsoft.EntityFrameworkCore;

using RadarPlural.Api;

using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);
var rotateSessionKeys = args.Contains("--rotate-session-keys");
var acknowledgeSessionLogout = args.Contains("--acknowledge-session-logout");
if ((rotateSessionKeys && (!acknowledgeSessionLogout || args.Contains("--migrate-only"))) ||
    (acknowledgeSessionLogout && !rotateSessionKeys))
{
    Console.Error.WriteLine("Use --rotate-session-keys with --acknowledge-session-logout, separately from --migrate-only. No operation was performed.");
    Environment.ExitCode = 2;
    return;
}
using var keyCertificates = DataProtectionCertificates.Load(builder.Configuration);
if (rotateSessionKeys && !keyCertificates.Enabled)
{
    Console.Error.WriteLine(SessionKeyRotation.GuardMessage);
    Environment.ExitCode = 2;
    return;
}
if (rotateSessionKeys)
{
    builder.Logging.AddFilter("Microsoft.AspNetCore.DataProtection", LogLevel.None);
    builder.Logging.AddFilter("Microsoft.EntityFrameworkCore", LogLevel.None);
    builder.Logging.AddFilter("Npgsql", LogLevel.None);
}


// Plataformas de hospedagem informam a porta em PORT; localmente a API continua em localhost:5080.
var port = Environment.GetEnvironmentVariable("PORT");
builder.WebHost.UseUrls(string.IsNullOrWhiteSpace(port) ? "http://localhost:5080" : $"http://0.0.0.0:{port}");
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 32768);

var npgsqlConnection = DatabaseUrl.ToNpgsql(builder.Configuration.GetConnectionString("Default") ?? throw new InvalidOperationException("Configure ConnectionStrings__Default para PostgreSQL."));
builder.Services.AddDbContext<AppDb>(o => o.UseNpgsql(npgsqlConnection));
// Adaptadores da Infrastructure (arquitetura limpa: a API compõe, o domínio só conhece as portas).
builder.Services.AddSingleton(_ => Npgsql.NpgsqlDataSource.Create(npgsqlConnection));
builder.Services.AddSingleton<RadarPlural.Domain.Billing.IUsageLedger, RadarPlural.Infrastructure.PgUsageLedger>();
builder.Services.AddSingleton(TimeProvider.System);
// Documentação interativa da API (Regulamento, seção 6): contrato em /openapi/v1.json e tela em /docs.
builder.Services.AddOpenApi();
builder.Services.AddSingleton<RadarPlural.Pipeline.IStoryReader, RadarPlural.Infrastructure.PgStoryReader>();
builder.Services.AddSingleton<RadarPlural.Pipeline.IAuditStore, RadarPlural.Infrastructure.PgAuditStore>();
// Auditor da comparação: simulado (B05). Trocar por Gemini (B09) é registrar outro IAuditor aqui.
builder.Services.AddSingleton<RadarPlural.Pipeline.IAuditor, RadarPlural.Infrastructure.SimulatedAuditor>();
builder.Services.AddSingleton<RadarPlural.Pipeline.Comparison.CompareStory>();

// RN02 na inicialização: nenhum plano oferecido pode dar prejuízo no pior caso. Se der, a API não sobe.
foreach (var plan in RadarPlural.Domain.Billing.PlanCatalog.All)
{
    var check = RadarPlural.Domain.Billing.Profitability.Check(plan, RadarPlural.Domain.Billing.PlanCatalog.Assumptions);
    if (check != RadarPlural.Domain.Billing.PlanCheck.Ok)
        throw new InvalidOperationException($"Plano '{plan.Id}' viola a regra de rentabilidade: {check}.");
}

// Chaves que protegem o cookie ficam no banco: reinício ou novo deploy do container não derruba as sessões.
var dataProtection = builder.Services.AddDataProtection().PersistKeysToDbContext<AppDb>().SetApplicationName("coreletter");
keyCertificates.Configure(dataProtection);

builder.Services.Configure<PasswordHasherOptions>(AuthenticationSecurity.ConfigurePasswordHasher);
builder.Services.AddSingleton<IPasswordHasher<Member>, PasswordHasher<Member>>();

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(o =>
{
    o.Cookie.Name = "radarplural.session";
    o.Cookie.HttpOnly = true;
    o.Cookie.SameSite = SameSiteMode.Strict;
    o.Cookie.SecurePolicy = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
    AuthenticationSecurity.ConfigureSession(o);
    o.Events.OnRedirectToLogin = c =>
    {
        c.Response.StatusCode = 401;
        return Task.CompletedTask;
    };
    o.Events.OnRedirectToAccessDenied = c =>
    {
        c.Response.StatusCode = 403;
        return Task.CompletedTask;
    };
});

builder.Services.AddAuthorization();
// Limite por IP. Memória de cada réplica: com N réplicas o limite efetivo é até N× (decisoes/0004).
// Configurável (RateLimit__PermitPerMinute) para teste de carga; padrão 60.
var permitPerMinute = builder.Configuration.GetValue("RateLimit:PermitPerMinute", 60);
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("api", context =>
        System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "local",
            _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
            {
                PermitLimit = permitPerMinute,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

var app = builder.Build();
// Operator-only path: exits before migrations, bootstrap, HTTP mappings and hosted application startup.
if (rotateSessionKeys)
{
    try
    {
        var manager = app.Services.GetRequiredService<Microsoft.AspNetCore.DataProtection.KeyManagement.IKeyManager>();
        var repository = app.Services.GetRequiredService<Microsoft.Extensions.Options.IOptions<Microsoft.AspNetCore.DataProtection.KeyManagement.KeyManagementOptions>>().Value.XmlRepository
            ?? throw new InvalidOperationException();
        var result = SessionKeyRotation.Execute(manager, repository, acknowledgeSessionLogout, keyCertificates.Enabled);
        app.Logger.LogInformation("Session-key rotation completed: {Created} protected key(s) created; {Revoked} previous key(s) revoked. Restart every application replica before validating logout.", result.ProtectedKeysCreated, result.PreviousKeysRevoked);
        Environment.ExitCode = 0;
    }
    catch
    {
        app.Logger.LogError(SessionKeyRotation.FailureMessage);
        Environment.ExitCode = 1;
    }
    await app.DisposeAsync();
    return;
}

if (keyCertificates.Enabled)
    app.Logger.LogInformation("Certificate protection is configured for newly persisted Data Protection keys; existing key-ring entries are not rewritten.");
else
    app.Logger.LogWarning("Data Protection key-ring XML has no certificate encryption configured. Database persistence alone does not protect key material at rest. See docs/CHAVES-DATA-PROTECTION.md.");

// Reject browser cross-origin mutations, including requests made with same-site cookies.
app.Use(async (context, next) =>
{
    if (context.Request.Method is not ("GET" or "HEAD" or "OPTIONS") && context.Request.Headers.TryGetValue("Origin", out var origins))
    {
        if (!Uri.TryCreate(origins.ToString(), UriKind.Absolute, out var origin) || origin.Authority != context.Request.Host.Value)
        {
            context.Response.StatusCode = 403;
            return;
        }
    }
    await next();
});

// Em produção o build Angular é copiado para wwwroot: front e API na mesma origem, sem CORS.
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseRateLimiter();

app.MapOpenApi();
app.MapScalarApiReference("/docs");
app.UseAuthentication();
app.UseAuthorization();

// Migrações versionadas; o administrador é promovido só se a conta já existir.
// Com várias réplicas (Kubernetes), migrar ao iniciar causa disputa: testado com 2 instâncias juntas, uma caiu com
// "column already exists" (decisoes/0004). Por isso:
//   --migrate-only                 aplica as migrações e sai (Job "coreletter-migrate" roda antes das réplicas);
//   Database__MigrateOnStartup=false   réplicas não migram (padrão true mantém Render e uso local como estão).
var migrateOnly = args.Contains("--migrate-only");
if (migrateOnly || builder.Configuration.GetValue("Database:MigrateOnStartup", true))
{
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<AppDb>().Database.MigrateAsync();
    if (migrateOnly)
    {
        app.Logger.LogInformation("Migrações aplicadas (--migrate-only).");
        return;
    }
}
{
    // BootstrapAdminEmail aceita um ou vários e-mails (vírgula, ponto e vírgula ou espaço). Ver Admin.cs.
    using var scope = app.Services.CreateScope();
    await AdminBootstrap.PromoteAsync(scope.ServiceProvider.GetRequiredService<AppDb>(), builder.Configuration["BootstrapAdminEmail"], app.Logger);
}
// Vivo (liveness): só diz que o processo responde. NÃO consulta o banco: se consultasse, uma queda do banco
// faria o Kubernetes reiniciar todas as réplicas da API à toa (decisoes/0004).
app.MapGet("/api/health", () => Results.Ok(new { status = "ok" }));
// Pronto (readiness): só recebe tráfego a réplica que alcança o banco. Falha = 503, o Service tira a réplica da rotação.
app.MapGet("/api/health/ready", async (AppDb db, CancellationToken ct) =>
{
    using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
    timeout.CancelAfter(TimeSpan.FromSeconds(2));
    try
    {
        return await db.Database.CanConnectAsync(timeout.Token)
            ? Results.Ok(new { status = "ready" })
            : Results.Json(new { status = "unavailable" }, statusCode: 503);
    }
    catch (Exception e) when (e is OperationCanceledException or System.Net.Sockets.SocketException or Npgsql.NpgsqlException)
    {
        return Results.Json(new { status = "unavailable" }, statusCode: 503);
    }
});

app.MapPost("/api/auth/register", async (RegisterInput input, AppDb db, IPasswordHasher<Member> hasher, HttpContext ctx) =>
{
    var email = input.Email?.Trim().ToLowerInvariant() ?? "";
    if (email.Length > 254 || !System.Net.Mail.MailAddress.TryCreate(email, out var address) || address.Address != email || string.IsNullOrWhiteSpace(input.DisplayName) || input.DisplayName.Length > 80 || input.Password is null || input.Password.Length < 10 || input.Password.Length > 128) return Error("Informe e-mail, nome (até 80) e senha de 10 a 128 caracteres.");
    if (await db.Members.AnyAsync(x => x.Email == email)) return Error("Não foi possível cadastrar esse e-mail.");
    var user = new Member { Email = email, DisplayName = input.DisplayName.Trim() };
    user.PasswordHash = hasher.HashPassword(user, input.Password);
    db.Members.Add(user);
    try
    {
        await db.SaveChangesAsync();
    }
    catch (DbUpdateException)
    {
        return Error("Não foi possível cadastrar esse e-mail.");
    }
    await SignIn(ctx, user);
    return Results.Ok(UserDto(user));
}).RequireRateLimiting("api");

app.MapPost("/api/auth/login", async (LoginInput input, AppDb db, IPasswordHasher<Member> hasher, HttpContext ctx) =>
{
    var user = await db.Members.SingleOrDefaultAsync(x => x.Email == (input.Email ?? "").Trim().ToLowerInvariant());
    var verification = user is null || input.Password is null || input.Password.Length > 128
        ? PasswordVerificationResult.Failed
        : hasher.VerifyHashedPassword(user, user.PasswordHash, input.Password);
    if (verification == PasswordVerificationResult.Failed) return Results.Json(new { error = "Credenciais inválidas." }, statusCode: 401);
    if (verification == PasswordVerificationResult.SuccessRehashNeeded)
    {
        user!.PasswordHash = hasher.HashPassword(user, input.Password!);
        await db.SaveChangesAsync();
    }
    await SignIn(ctx, user!);
    return Results.Ok(UserDto(user!));
}).RequireRateLimiting("api");

app.MapPost("/api/auth/logout", async (HttpContext ctx) =>
{
    await ctx.SignOutAsync();
    return Results.NoContent();
}).RequireAuthorization().RequireRateLimiting("api");

app.MapGet("/api/auth/me", async (HttpContext ctx, AppDb db) =>
{
    var user = await db.Members.FindAsync(Id(ctx));
    return user is null ? Results.Unauthorized() : Results.Ok(UserDto(user));
}).RequireAuthorization().RequireRateLimiting("api");

// Opções de onboarding e interesses ficam no mesmo catálogo usado pela ingestão.
app.MapGet("/api/topics", () => Results.Ok(new
{
    items = RadarPlural.Ingestion.SourceCatalog.Areas.Select(x => new { id = x.Key, label = x.Value })
})).RequireRateLimiting("api");

app.MapGet("/api/me/interests", async (HttpContext ctx, AppDb db) =>
{
    var memberId = Id(ctx);
    var selected = await db.MemberInterests.AsNoTracking()
        .Where(x => x.MemberId == memberId)
        .Select(x => x.Topic)
        .ToListAsync();
    var selectedSet = selected.ToHashSet(StringComparer.Ordinal);
    var topics = RadarPlural.Ingestion.SourceCatalog.Areas.Keys.Where(selectedSet.Contains).ToArray();
    return Results.Ok(new { topics });
}).RequireAuthorization().RequireRateLimiting("api");

app.MapPut("/api/me/interests", async (InterestInput input, HttpContext ctx, AppDb db, CancellationToken ct) =>
{
    var catalog = RadarPlural.Ingestion.SourceCatalog.Areas;
    if (input.Topics is null || input.Topics.Length > catalog.Count)
        return Error("Informe uma lista de temas válida.");

    var normalized = new List<string>(input.Topics.Length);
    foreach (var value in input.Topics)
    {
        var topic = value?.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(topic) || !catalog.ContainsKey(topic))
            return Error("A lista contém um tema inválido.");
        normalized.Add(topic);
    }

    var requested = normalized.ToHashSet(StringComparer.Ordinal);
    var topics = catalog.Keys.Where(requested.Contains).ToArray();
    var memberId = Id(ctx);

    await using var transaction = await db.Database.BeginTransactionAsync(ct);
    // Serializa substituições concorrentes da mesma conta; o resultado final é uma seleção completa.
    var member = await db.Members
        .FromSqlInterpolated($"SELECT * FROM \"Members\" WHERE \"Id\" = {memberId} FOR UPDATE")
        .SingleOrDefaultAsync(ct);
    if (member is null) return Results.Unauthorized();

    var existing = await db.MemberInterests.Where(x => x.MemberId == memberId).ToListAsync(ct);
    var existingSet = existing.Select(x => x.Topic).ToHashSet(StringComparer.Ordinal);
    if (!existingSet.SetEquals(requested))
    {
        db.MemberInterests.RemoveRange(existing.Where(x => !requested.Contains(x.Topic)));
        db.MemberInterests.AddRange(topics.Where(x => !existingSet.Contains(x))
            .Select(x => new MemberInterest { MemberId = memberId, Topic = x }));
        await db.SaveChangesAsync(ct);
    }
    await transaction.CommitAsync(ct);
    return Results.Ok(new { topics });
}).RequireAuthorization().RequireRateLimiting("api");

app.MapGet("/api/posts", async (HttpContext ctx, AppDb db, int page = 1, int pageSize = 20, string? topic = null, string? type = null) =>
{
    if (page < 1 || page > 1000000) return Error("Página deve estar entre 1 e 1000000.");
    pageSize = Math.Clamp(pageSize, 1, 50);
    var q = db.Posts.AsNoTracking().Where(x => !x.Hidden && x.ModerationStatus == PublicationStatus.Approved);
    if (!string.IsNullOrWhiteSpace(topic)) q = q.Where(x => x.Topic.ToLower().Contains(topic.ToLower()));
    if (!string.IsNullOrWhiteSpace(type)) q = q.Where(x => x.Type == type);
    var total = await q.CountAsync();
    var posts = await q.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
    var memberId = ctx.User.Identity?.IsAuthenticated == true ? Id(ctx) : Guid.Empty;
    var postIds = posts.Select(x => x.Id).ToList();
    var saved = await db.Saved.Where(x => x.MemberId == memberId && postIds.Contains(x.PostId)).Select(x => x.PostId).ToListAsync();
    return Results.Ok(new { items = posts.Select(p => PostDto(p, saved.Contains(p.Id))), page, pageSize, total });
});

// Notícias coletadas automaticamente das fontes aprovadas (RadarPlural.Worker). Leitura pública.
app.MapGet("/api/news", async (AppDb db, int page = 1, int pageSize = 20, string? topic = null, string? source = null) =>
{
    if (page < 1 || page > 1000000) return Error("Página deve estar entre 1 e 1000000.");
    pageSize = Math.Clamp(pageSize, 1, 50);
    var q = db.FeedItems.AsNoTracking().Where(x => x.Status == "triado");
    if (!string.IsNullOrWhiteSpace(topic)) q = q.Where(x => x.Topic == topic.Trim().ToLower());
    if (!string.IsNullOrWhiteSpace(source)) q = q.Where(x => x.SourceId == source.Trim());
    var total = await q.CountAsync();
    var items = await q.OrderByDescending(x => x.PublishedAt ?? x.CollectedAt).ThenByDescending(x => x.Id)
        .Skip((page - 1) * pageSize).Take(pageSize)
        .Select(x => new { x.Id, x.SourceId, x.SourceName, x.Topic, x.Url, x.Title, x.Summary, x.PublishedAt, x.CollectedAt })
        .ToListAsync();
    return Results.Ok(new { items, page, pageSize, total });
}).RequireRateLimiting("api");

// Histórias: a mesma notícia em veículos diferentes (agrupamento do Worker). minSources=2 mostra só as corroboradas.
app.MapGet("/api/stories", async (AppDb db, int page = 1, int pageSize = 20, string? topic = null, int minSources = 1) =>
{
    if (page < 1 || page > 1000000) return Error("Página deve estar entre 1 e 1000000.");
    pageSize = Math.Clamp(pageSize, 1, 50);
    minSources = Math.Clamp(minSources, 1, 50);
    var q = db.Stories.AsNoTracking().Where(x => x.SourceCount >= minSources);
    if (!string.IsNullOrWhiteSpace(topic)) q = q.Where(x => x.Topic == topic.Trim().ToLower());
    var total = await q.CountAsync();
    var stories = await q.OrderByDescending(x => x.LastPublishedAt).ThenByDescending(x => x.Id)
        .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
    var ids = stories.Select(x => x.Id).ToList();
    var items = await db.FeedItems.AsNoTracking().Where(x => x.StoryId != null && ids.Contains(x.StoryId.Value) && x.Status == "triado")
        .OrderBy(x => x.PublishedAt ?? x.CollectedAt)
        .Select(x => new { x.Id, StoryId = x.StoryId!.Value, x.SourceId, x.SourceName, x.Url, x.Title, x.PublishedAt })
        .ToListAsync();
    return Results.Ok(new
    {
        items = stories.Select(s => new
        {
            s.Id, s.Title, s.Topic, s.Status, s.SourceCount, s.ItemCount, s.FirstPublishedAt, s.LastPublishedAt,
            items = items.Where(i => i.StoryId == s.Id).Select(i => new { i.Id, i.SourceId, i.SourceName, i.Url, i.Title, i.PublishedAt })
        }),
        page, pageSize, total
    });
}).RequireRateLimiting("api");

// Feed autenticado: usa os interesses salvos; sem seleção, volta ao conjunto geral de histórias corroboradas.
app.MapGet("/api/me/feed", async (HttpContext ctx, AppDb db, int page = 1, int pageSize = 12, int minSources = 2, CancellationToken ct = default) =>
{
    if (page < 1 || page > 1000000) return Error("Página deve estar entre 1 e 1000000.");
    pageSize = Math.Clamp(pageSize, 1, 24);
    minSources = Math.Clamp(minSources, 2, 50);

    var memberId = Id(ctx);
    if (!await db.Members.AsNoTracking().AnyAsync(x => x.Id == memberId, ct)) return Results.Unauthorized();
    var selected = await db.MemberInterests.AsNoTracking()
        .Where(x => x.MemberId == memberId)
        .Select(x => x.Topic)
        .ToListAsync(ct);
    var selectedSet = selected.ToHashSet(StringComparer.Ordinal);
    var topics = RadarPlural.Ingestion.SourceCatalog.Areas.Keys.Where(selectedSet.Contains).ToArray();

    var query = db.Stories.AsNoTracking().Where(x => x.SourceCount >= minSources);
    if (topics.Length > 0) query = query.Where(x => topics.Contains(x.Topic));
    var total = await query.CountAsync(ct);
    var stories = await query.OrderByDescending(x => x.LastPublishedAt).ThenByDescending(x => x.Id)
        .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
    var ids = stories.Select(x => x.Id).ToList();
    var sources = await db.FeedItems.AsNoTracking()
        .Where(x => x.StoryId != null && ids.Contains(x.StoryId.Value) && x.Status == "triado")
        .OrderBy(x => x.PublishedAt ?? x.CollectedAt)
        .Select(x => new { Id = x.Id, StoryId = x.StoryId!.Value, x.SourceId, x.SourceName, x.Url, x.Title, x.PublishedAt })
        .ToListAsync(ct);
    var videos = await db.StoryVideoAssets.AsNoTracking().Where(x => ids.Contains(x.StoryId))
        .Select(x => new StoryVideoSummary(x.StoryId, x.Status, x.AssetUrl, x.ContentType, x.DurationSeconds, x.Transcript, x.GeneratedAt))
        .ToDictionaryAsync(x => x.StoryId, ct);

    return Results.Ok(new
    {
        mode = topics.Length > 0 ? "interests" : "general",
        topics,
        items = stories.Select(story => new
        {
            story.Id, story.Title, story.Topic, story.SourceCount, story.ItemCount,
            story.FirstPublishedAt, story.LastPublishedAt,
            sources = sources.Where(source => source.StoryId == story.Id)
                .Select(source => new { source.Id, source.SourceId, source.SourceName, source.Url, source.Title, source.PublishedAt }),
            video = VideoDto(videos.GetValueOrDefault(story.Id))
        }),
        page, pageSize, total
    });
}).RequireAuthorization().RequireRateLimiting("api");

app.MapGet("/api/videos/{storyId:guid}", async (Guid storyId, AppDb db, CancellationToken ct) =>
{
    var asset = await db.StoryVideoAssets.AsNoTracking()
        .Where(x => x.StoryId == storyId && x.Status == "ready" && x.Content != null)
        .Select(x => new { x.Content, x.ContentType })
        .SingleOrDefaultAsync(ct);
    return asset is null
        ? Results.NotFound()
        : Results.File(asset.Content!, asset.ContentType ?? "video/mp4", enableRangeProcessing: true);
}).RequireRateLimiting("api");

app.MapGet("/api/posts/saved", async (HttpContext ctx, AppDb db) =>
{
    var memberId = Id(ctx);
    var posts = await db.Posts.AsNoTracking().Where(x => !x.Hidden && x.ModerationStatus == PublicationStatus.Approved && db.Saved.Any(s => s.PostId == x.Id && s.MemberId == memberId)).OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id).Take(100).ToListAsync();
    return Results.Ok(new { items = posts.Select(p => PostDto(p, true)), page = 1, pageSize = 100, total = posts.Count });
}).RequireAuthorization().RequireRateLimiting("api");

app.MapPost("/api/posts", async (PostInput input, HttpContext ctx, AppDb db) =>
{
    if (!Rules.ValidUrl(input.Url) || input.Url.Length > 2048 || string.IsNullOrWhiteSpace(input.Title) || input.Title.Length > 180 || string.IsNullOrWhiteSpace(input.Topic) || input.Topic.Length > 60 || input.Type is not ("article" or "podcast" or "music") || (input.Comment?.Length ?? 0) > 2000) return Error("Link http(s), título (180), tema (60), tipo válido e comentário (2000) são necessários.");
    var user = await db.Members.FindAsync(Id(ctx));
    if (user is null) return Results.Unauthorized();
    var post = new Post { Url = input.Url.Trim(), Title = input.Title.Trim(), Topic = input.Topic.Trim(), Type = input.Type, Comment = input.Comment?.Trim() ?? "", AuthorId = user.Id, AuthorName = user.DisplayName };
    db.Posts.Add(post);
    await db.SaveChangesAsync();
    return Results.Created($"/api/posts/{post.Id}", PostDto(post, false));
}).RequireAuthorization().RequireRateLimiting("api");

app.MapDelete("/api/posts/{id:guid}", async (Guid id, HttpContext ctx, AppDb db) =>
{
    var post = await db.Posts.FindAsync(id);
    if (post is null) return Results.NotFound();
    if (post.AuthorId != Id(ctx)) return Results.Forbid();
    db.Posts.Remove(post);
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization().RequireRateLimiting("api");

app.MapPut("/api/posts/{id:guid}/save", async (Guid id, HttpContext ctx, AppDb db) =>
{
    if (!await db.Posts.AnyAsync(x => x.Id == id && !x.Hidden && x.ModerationStatus == PublicationStatus.Approved)) return Results.NotFound();
    var memberId = Id(ctx);
    await db.Database.ExecuteSqlInterpolatedAsync($"INSERT INTO \"Saved\" (\"MemberId\", \"PostId\") VALUES ({memberId}, {id}) ON CONFLICT DO NOTHING");
    return Results.NoContent();
}).RequireAuthorization().RequireRateLimiting("api");

app.MapDelete("/api/posts/{id:guid}/save", async (Guid id, HttpContext ctx, AppDb db) =>
{
    var memberId = Id(ctx);
    await db.Saved.Where(x => x.PostId == id && x.MemberId == memberId).ExecuteDeleteAsync();
    return Results.NoContent();
}).RequireAuthorization().RequireRateLimiting("api");

app.MapPost("/api/posts/{id:guid}/reports", async (Guid id, ReportInput input, HttpContext ctx, AppDb db) =>
{
    if (string.IsNullOrWhiteSpace(input.Reason) || input.Reason.Length > 1000) return Error("Informe motivo de até 1000 caracteres.");
    if (!await db.Posts.AnyAsync(x => x.Id == id && !x.Hidden && x.ModerationStatus == PublicationStatus.Approved)) return Results.NotFound();
    db.Reports.Add(new Report { PostId = id, MemberId = Id(ctx), Reason = input.Reason.Trim() });
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization().RequireRateLimiting("api");

// Planos e números da regra de rentabilidade (RN01–RN04). Público: transparência para o usuário e demo na banca.
app.MapGet("/api/plans", () =>
{
    var c = RadarPlural.Domain.Billing.PlanCatalog.Assumptions;
    return Results.Ok(new
    {
        assumptions = new { c.CostPerComparison, c.DeliveryCostPerPaid, c.MinimumMargin, c.MaxFreeCostPerUser, c.FixedMonthlyCost, hypothetical = true },
        plans = RadarPlural.Domain.Billing.PlanCatalog.All.Select(p => new
        {
            p.Id, p.Name, p.MonthlyPrice, p.MonthlyComparisons,
            maxVariableCost = RadarPlural.Domain.Billing.Profitability.MaxVariableCost(p, c),
            margin = RadarPlural.Domain.Billing.Profitability.Margin(p, c),
            minimumPrice = p.MonthlyPrice > 0 ? RadarPlural.Domain.Billing.Profitability.MinimumPrice(p, c) : (decimal?)null,
            breakEvenSubscribers = p.MonthlyPrice > 0 ? RadarPlural.Domain.Billing.Profitability.BreakEvenSubscribers(p, c) : (int?)null
        })
    });
});

// Uso do mês do usuário logado (RN01).
app.MapGet("/api/me/usage", async (HttpContext ctx, AppDb db, RadarPlural.Domain.Billing.IUsageLedger ledger, CancellationToken ct) =>
{
    var memberId = Id(ctx);
    var member = await db.Members.AsNoTracking().SingleOrDefaultAsync(x => x.Id == memberId, ct);
    if (member is null) return Results.Unauthorized();
    var plan = RadarPlural.Domain.Billing.PlanCatalog.Find(member.PlanId);
    var now = DateTimeOffset.UtcNow;
    return Results.Ok(new { planId = plan.Id, planName = plan.Name, month = RadarPlural.Domain.Billing.UsageRules.MonthKey(now), used = await ledger.UsedAsync(member.Id, now, ct), quota = plan.MonthlyComparisons });
}).RequireAuthorization().RequireRateLimiting("api");

// Painel administrativo (membros, planos, administradores e indicadores): Admin.cs.
app.MapAdmin();
app.MapLikes();
app.MapNewsReferences();
app.MapCommunityModeration();

// Comparação mais recente de uma história (contrato v1). Pública. "outdated" = a história mudou depois.
app.MapGet("/api/stories/{id:guid}/comparison", async (Guid id, RadarPlural.Pipeline.IAuditStore audits, RadarPlural.Pipeline.IStoryReader stories, CancellationToken ct) =>
{
    var latest = await audits.LatestAsync(id, ct);
    if (latest is null) return Results.NotFound(new { error = "Esta história ainda não foi comparada.", code = "ainda_nao_comparada" });
    var story = await stories.ReadAsync(id, ct);
    return Results.Ok(new { comparison = latest.Value.Result, outdated = story is not null && story.Version != latest.Value.StoryVersion });
}).RequireRateLimiting("api");

// Comparar agora (contrato v1 + RN01/RN03): cache de 24 h não gasta quota; Idempotency-Key evita cobrança dupla.
app.MapPost("/api/comparisons", async (CompareInput input, HttpContext ctx, AppDb db, RadarPlural.Pipeline.Comparison.CompareStory compare, CancellationToken ct) =>
{
    if (input.StoryId is not { } storyId) return Results.BadRequest(new { error = "Informe storyId.", code = "entrada_invalida" });
    var key = Guid.TryParse(ctx.Request.Headers["Idempotency-Key"], out var k) ? k : Guid.NewGuid();
    var memberId = Id(ctx);
    var member = await db.Members.AsNoTracking().SingleOrDefaultAsync(x => x.Id == memberId, ct);
    if (member is null) return Results.Unauthorized();
    var outcome = await compare.RunAsync(member.Id, RadarPlural.Domain.Billing.PlanCatalog.Find(member.PlanId), storyId, key, ct);
    return outcome.ErrorCode switch
    {
        null => Results.Ok(new { comparison = outcome.Result, usage = new { units = outcome.Units, fromCache = outcome.FromCache } }),
        "historia_inexistente" => Results.NotFound(new { error = "História não encontrada.", code = outcome.ErrorCode }),
        "entrada_invalida" => Results.BadRequest(new { error = "A história precisa de 2 ou mais fontes para comparar.", code = outcome.ErrorCode }),
        "quota_esgotada" => Results.Json(new { error = "Você usou todas as comparações do seu plano neste mês.", code = outcome.ErrorCode }, statusCode: 403),
        "chave_reutilizada" => Results.Problem(
            title: "Chave de idempotência já utilizada.",
            detail: "Esta chave de idempotência já foi usada em outra comparação. Gere uma nova chave para tentar novamente.",
            statusCode: StatusCodes.Status409Conflict,
            extensions: new Dictionary<string, object?>
            {
                ["code"] = outcome.ErrorCode,
                ["error"] = "Esta chave de idempotência já foi usada em outra comparação. Gere uma nova chave para tentar novamente."
            }),
        _ => Results.Json(new { error = "O comparador está indisponível. Nada foi descontado da sua quota.", code = outcome.ErrorCode }, statusCode: 503)
    };
}).RequireAuthorization().RequireRateLimiting("api");

// Denúncia de publicação já ocultada está resolvida: sai da fila de moderação (docs/PRODUCAO.md, item 6).
app.MapGet("/api/moderation/reports", async (HttpContext ctx, AppDb db) =>
{
    if (!await CommunityModeration.IsActiveAdminAsync(ctx, db)) return Results.StatusCode(403);
    return Results.Ok(await db.Reports.AsNoTracking().Where(x => db.Posts.Any(p => p.Id == x.PostId && !p.Hidden && p.ModerationStatus == PublicationStatus.Approved))
        .OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id).Take(100).Select(x => new { x.Id, x.PostId, x.Reason, x.CreatedAt }).ToListAsync());
}).RequireAuthorization(p => p.RequireRole("admin")).RequireRateLimiting("api");

app.MapPut("/api/moderation/posts/{id:guid}/hide", async (Guid id, HttpContext ctx, AppDb db) =>
{
    if (!await CommunityModeration.IsActiveAdminAsync(ctx, db)) return Results.StatusCode(403);
    var post = await db.Posts.FindAsync(id);
    if (post is null) return Results.NotFound();
    post.Hidden = true;
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization(p => p.RequireRole("admin")).RequireRateLimiting("api");

app.MapFallback("/api/{**path}", () => Results.NotFound(new { error = "Endpoint não encontrado." }));
app.MapFallbackToFile("index.html");

app.Run();

static Guid Id(HttpContext ctx) => Guid.Parse(ctx.User.FindFirstValue(ClaimTypes.NameIdentifier)!);

static object UserDto(Member user) => new { user.Id, user.Email, user.DisplayName, user.IsAdmin };

static object PostDto(Post p, bool saved) => new { p.Id, p.Url, p.Title, p.Topic, p.Type, p.Comment, p.AuthorId, p.AuthorName, p.CreatedAt, p.ModerationStatus, isSaved = saved };

static object VideoDto(StoryVideoSummary? asset) => new
{
    status = asset?.Status ?? "not_generated",
    url = asset?.Status == "ready" ? asset.AssetUrl : null,
    durationSeconds = asset?.DurationSeconds,
    transcript = asset?.Transcript,
    generatedAt = asset?.GeneratedAt
};

static IResult Error(string message) => Results.BadRequest(new { error = message });

static Task SignIn(HttpContext ctx, Member user)
{
    var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, user.Id.ToString()), new(ClaimTypes.Name, user.DisplayName) };
    if (user.IsAdmin) claims.Add(new(ClaimTypes.Role, "admin"));
    return ctx.SignInAsync(new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme)));
}
public partial class Program { }
record PlanInput(string? PlanId);
record CompareInput(Guid? StoryId);
