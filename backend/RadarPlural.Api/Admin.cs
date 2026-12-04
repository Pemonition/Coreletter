using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using RadarPlural.Domain.Billing;

namespace RadarPlural.Api;

// Contas promovidas na inicialização (variável BootstrapAdminEmail). Aceita vários e-mails, separados por vírgula,
// ponto e vírgula ou espaço, para cada pessoa da equipe ter a própria conta administrativa sem editar o banco à mão.
public static class AdminBootstrap
{
    public static IReadOnlyList<string> ParseEmails(string? value) =>
        string.IsNullOrWhiteSpace(value)
            ? []
            : value.Split([',', ';', ' ', '\t', '\r', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(x => x.ToLowerInvariant())
                .Distinct(StringComparer.Ordinal)
                .ToList();

    public static async Task PromoteAsync(AppDb db, string? configured, ILogger logger)
    {
        var emails = ParseEmails(configured);
        if (emails.Count == 0) return;
        var members = await db.Members.Where(x => emails.Contains(x.Email)).ToListAsync();
        foreach (var member in members)
        {
            member.IsAdmin = true;
            // Admin de demonstração precisa testar mais de 3 comparações (issue #49); sem exceção na regra de quota.
            member.PlanId = PlanCatalog.Plus.Id;
        }
        await db.SaveChangesAsync();
        // Sem e-mails no log (dado pessoal): só as quantidades.
        logger.LogInformation("BootstrapAdminEmail: {Promoted} de {Configured} conta(s) promovida(s) a administradora(s).", members.Count, emails.Count);
        if (members.Count < emails.Count)
            logger.LogWarning("BootstrapAdminEmail: {Missing} e-mail(s) sem conta cadastrada. Cadastre a conta e reinicie a API.", emails.Count - members.Count);
    }
}

public record AdminFlagInput(bool? IsAdmin);

// Painel administrativo: membros, planos e indicadores. Tudo exige papel admin E confirmação no banco a cada pedido,
// para que rebaixar alguém valha na hora, sem esperar o cookie de 8 h expirar.
public static class AdminEndpoints
{
    // Dias dos gráficos contados no fuso do público (Brasil), não em UTC.
    private const string TimeZone = "America/Sao_Paulo";

    public static void MapAdmin(this WebApplication app)
    {
        var admin = app.MapGroup("/api/admin")
            .RequireAuthorization(p => p.RequireRole("admin"))
            .RequireRateLimiting("api")
            .AddEndpointFilter(async (ctx, next) =>
            {
                var http = ctx.HttpContext;
                var id = Guid.Parse(http.User.FindFirstValue(ClaimTypes.NameIdentifier)!);
                var db = http.RequestServices.GetRequiredService<AppDb>();
                if (!await db.Members.AsNoTracking().AnyAsync(x => x.Id == id && x.IsAdmin)) return Results.StatusCode(StatusCodes.Status403Forbidden);
                return await next(ctx);
            });

        admin.MapGet("/members", async (AppDb db, int page = 1, int pageSize = 25, string? search = null, string? plan = null, bool? isAdmin = null, CancellationToken ct = default) =>
        {
            if (page < 1 || page > 100000) return Results.BadRequest(new { error = "Página inválida." });
            pageSize = Math.Clamp(pageSize, 1, 100);
            var month = UsageRules.MonthKey(DateTimeOffset.UtcNow);
            var q = db.Members.AsNoTracking();
            if (!string.IsNullOrWhiteSpace(search))
            {
                var pattern = "%" + search.Trim().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_") + "%";
                q = q.Where(x => EF.Functions.ILike(x.Email, pattern) || EF.Functions.ILike(x.DisplayName, pattern));
            }
            if (!string.IsNullOrWhiteSpace(plan)) q = q.Where(x => x.PlanId == plan.Trim().ToLower());
            if (isAdmin is { } flag) q = q.Where(x => x.IsAdmin == flag);
            var total = await q.CountAsync(ct);
            var rows = await q
                .OrderByDescending(x => x.CreatedAt.HasValue).ThenByDescending(x => x.CreatedAt).ThenBy(x => x.Email)
                .Skip((page - 1) * pageSize).Take(pageSize)
                .Select(x => new
                {
                    x.Id, x.Email, x.DisplayName, x.PlanId, x.IsAdmin, x.CreatedAt,
                    UsedThisMonth = db.UsageMonths.Where(u => u.MemberId == x.Id && u.Month == month).Select(u => u.Used).FirstOrDefault(),
                    Interests = db.MemberInterests.Count(i => i.MemberId == x.Id)
                })
                .ToListAsync(ct);
            var items = rows.Select(x =>
            {
                var p = PlanCatalog.Find(x.PlanId);
                return new { x.Id, x.Email, x.DisplayName, planId = p.Id, planName = p.Name, x.IsAdmin, x.CreatedAt, x.UsedThisMonth, quota = p.MonthlyComparisons, x.Interests };
            });
            return Results.Ok(new { items, page, pageSize, total, month });
        });

        // Sem pagamento real no TCC: o administrador troca o plano para demonstrar upgrade/downgrade.
        admin.MapPut("/members/{id:guid}/plan", async (Guid id, PlanInput input, AppDb db) =>
        {
            if (PlanCatalog.All.All(p => p.Id != input.PlanId)) return Results.BadRequest(new { error = "Plano inexistente." });
            var member = await db.Members.SingleOrDefaultAsync(x => x.Id == id);
            if (member is null) return Results.NotFound();
            member.PlanId = input.PlanId!;
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        admin.MapPut("/members/{id:guid}/admin", async (Guid id, AdminFlagInput input, HttpContext http, AppDb db) =>
        {
            if (input.IsAdmin is not { } flag) return Results.BadRequest(new { error = "Informe isAdmin." });
            // Evita que o último (ou único) administrador se tranque fora do painel por engano.
            if (!flag && id == Guid.Parse(http.User.FindFirstValue(ClaimTypes.NameIdentifier)!))
                return Results.BadRequest(new { error = "Você não pode remover o seu próprio acesso de administrador.", code = "auto_rebaixamento" });
            var member = await db.Members.SingleOrDefaultAsync(x => x.Id == id);
            if (member is null) return Results.NotFound();
            member.IsAdmin = flag;
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        admin.MapGet("/stats", async (NpgsqlDataSource data, int days = 30, CancellationToken ct = default) =>
        {
            days = Math.Clamp(days, 7, 90);
            var now = DateTimeOffset.UtcNow;
            var month = UsageRules.MonthKey(now);
            var since = now.AddDays(-days);

            await using var conn = await data.OpenConnectionAsync(ct);

            var byPlanRows = await ListAsync(conn, """SELECT "PlanId", count(*)::int FROM "Members" GROUP BY "PlanId" """, r => (Plan: r.GetString(0), Count: r.GetInt32(1)), ct);
            var byPlan = PlanCatalog.All.Select(p => new { planId = p.Id, planName = p.Name, count = byPlanRows.Where(x => PlanCatalog.Find(x.Plan).Id == p.Id).Sum(x => x.Count) }).ToList();
            var memberTotals = await RowAsync(conn, """
                SELECT count(*)::int,
                       count(*) FILTER (WHERE "IsAdmin")::int,
                       count(*) FILTER (WHERE "CreatedAt" >= now() - interval '7 days')::int,
                       count(*) FILTER (WHERE "CreatedAt" >= $1)::int,
                       count(*) FILTER (WHERE "CreatedAt" IS NULL)::int,
                       (SELECT count(DISTINCT "MemberId")::int FROM "MemberInterests")
                FROM "Members"
                """, r => new { total = r.GetInt32(0), admins = r.GetInt32(1), newLast7Days = r.GetInt32(2), newLastDays = r.GetInt32(3), withoutSignupDate = r.GetInt32(4), withInterests = r.GetInt32(5) }, ct, since);

            var usageRows = await ListAsync(conn, """
                SELECT m."PlanId", coalesce(sum(u."Used"), 0)::int, count(u."MemberId") FILTER (WHERE u."Used" > 0)::int, count(*)::int
                FROM "Members" m LEFT JOIN "UsageMonths" u ON u."MemberId" = m."Id" AND u."Month" = $1
                GROUP BY m."PlanId"
                """, r => (Plan: r.GetString(0), Used: r.GetInt32(1), Active: r.GetInt32(2), Members: r.GetInt32(3)), ct, month);
            var usageByPlan = PlanCatalog.All.Select(p =>
            {
                var rows = usageRows.Where(x => PlanCatalog.Find(x.Plan).Id == p.Id).ToList();
                return new { planId = p.Id, planName = p.Name, used = rows.Sum(x => x.Used), quota = rows.Sum(x => x.Members) * p.MonthlyComparisons, activeMembers = rows.Sum(x => x.Active) };
            }).ToList();

            var paying = byPlan.Where(x => PlanCatalog.Find(x.planId).MonthlyPrice > 0).Sum(x => x.count);
            var mrr = byPlan.Sum(x => PlanCatalog.Find(x.planId).MonthlyPrice * x.count);
            var variableCost = usageByPlan.Sum(x => x.used) * PlanCatalog.Assumptions.CostPerComparison + paying * PlanCatalog.Assumptions.DeliveryCostPerPaid;

            var signups = await SeriesAsync(conn, """
                SELECT ("CreatedAt" AT TIME ZONE $2)::date, count(*)::int FROM "Members" WHERE "CreatedAt" >= $1 GROUP BY 1
                """, since, ct);
            var comparisons = await SeriesAsync(conn, """
                SELECT ("CreatedAt" AT TIME ZONE $2)::date, count(*)::int FROM "StoryAudits" WHERE "CreatedAt" >= $1 GROUP BY 1
                """, since, ct);
            var collected = await ListAsync(conn, """
                SELECT ("CollectedAt" AT TIME ZONE $2)::date, count(*) FILTER (WHERE "Status" = 'triado')::int, count(*) FILTER (WHERE "Status" <> 'triado')::int
                FROM "FeedItems" WHERE "CollectedAt" >= $1 GROUP BY 1
                """, r => (Day: DateOnly.FromDateTime(r.GetDateTime(0)), Kept: r.GetInt32(1), Discarded: r.GetInt32(2)), ct, since, TimeZone);

            var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(now, TimeZoneInfo.FindSystemTimeZoneById(TimeZone)).DateTime);
            var dayList = Enumerable.Range(0, days).Select(i => today.AddDays(i - days + 1)).ToList();

            var content = await RowAsync(conn, """
                SELECT (SELECT count(*)::int FROM "FeedItems" WHERE "CollectedAt" >= $1),
                       (SELECT count(*)::int FROM "FeedItems" WHERE "CollectedAt" >= $1 AND "Status" <> 'triado'),
                       (SELECT count(*)::int FROM "Stories"),
                       (SELECT count(*)::int FROM "Stories" WHERE "SourceCount" >= 2),
                       (SELECT count(*)::int FROM "StoryAudits"),
                       (SELECT count(*)::int FROM "StoryVideoAssets" WHERE "Status" = 'ready'),
                       (SELECT max("CollectedAt") FROM "FeedItems")
                """, r => new
                {
                    feedItemsLastDays = r.GetInt32(0), discardedLastDays = r.GetInt32(1), stories = r.GetInt32(2), corroboratedStories = r.GetInt32(3),
                    comparisons = r.GetInt32(4), videosReady = r.GetInt32(5), lastCollectedAt = r.IsDBNull(6) ? (DateTimeOffset?)null : new DateTimeOffset(r.GetDateTime(6), TimeSpan.Zero)
                }, ct, since);

            var interestRows = await ListAsync(conn, """SELECT "Topic", count(*)::int FROM "MemberInterests" GROUP BY 1""", r => (Topic: r.GetString(0), Members: r.GetInt32(1)), ct);
            var interests = RadarPlural.Ingestion.SourceCatalog.Areas
                .Select(a => new { topic = a.Key, label = a.Value, members = interestRows.Where(x => x.Topic == a.Key).Sum(x => x.Members) })
                .OrderByDescending(x => x.members).ThenBy(x => x.label).ToList();
            var newsByTopic = await ListAsync(conn, """
                SELECT "Topic", count(*)::int FROM "FeedItems" WHERE "CollectedAt" >= $1 AND "Status" = 'triado' GROUP BY 1 ORDER BY 2 DESC
                """, r => new { topic = r.GetString(0), label = RadarPlural.Ingestion.SourceCatalog.Areas.GetValueOrDefault(r.GetString(0), r.GetString(0)), count = r.GetInt32(1) }, ct, since);
            var topSources = await ListAsync(conn, """
                SELECT "SourceName", count(*) FILTER (WHERE "Status" = 'triado')::int, count(*) FILTER (WHERE "Status" <> 'triado')::int
                FROM "FeedItems" WHERE "CollectedAt" >= $1 GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 12
                """, r => new { sourceName = r.GetString(0), kept = r.GetInt32(1), discarded = r.GetInt32(2) }, ct, since);
            var community = await RowAsync(conn, """
                SELECT (SELECT count(*)::int FROM "Posts"), (SELECT count(*)::int FROM "Posts" WHERE "Hidden"),
                       (SELECT count(*)::int FROM "Reports" r WHERE EXISTS (SELECT 1 FROM "Posts" p WHERE p."Id" = r."PostId" AND NOT p."Hidden")),
                       (SELECT count(*)::int FROM "Saved")
                """, r => new { posts = r.GetInt32(0), hiddenPosts = r.GetInt32(1), openReports = r.GetInt32(2), savedPosts = r.GetInt32(3) }, ct);

            return Results.Ok(new
            {
                generatedAt = now,
                days,
                month,
                members = new { memberTotals.total, memberTotals.admins, memberTotals.newLast7Days, memberTotals.newLastDays, memberTotals.withoutSignupDate, memberTotals.withInterests, byPlan },
                revenue = new
                {
                    hypothetical = true,
                    payingMembers = paying,
                    monthlyRecurring = mrr,
                    estimatedVariableCost = Math.Round(variableCost, 2),
                    estimatedMargin = Math.Round(mrr - variableCost, 2),
                    breakEvenSubscribers = Profitability.BreakEvenSubscribers(PlanCatalog.Plus, PlanCatalog.Assumptions)
                },
                usage = new { month, comparisonsUsed = usageByPlan.Sum(x => x.used), quotaTotal = usageByPlan.Sum(x => x.quota), activeMembers = usageByPlan.Sum(x => x.activeMembers), byPlan = usageByPlan },
                signupsByDay = dayList.Select(d => new { date = d, count = signups.GetValueOrDefault(d) }),
                comparisonsByDay = dayList.Select(d => new { date = d, count = comparisons.GetValueOrDefault(d) }),
                collectionByDay = dayList.Select(d => new { date = d, kept = collected.Where(x => x.Day == d).Sum(x => x.Kept), discarded = collected.Where(x => x.Day == d).Sum(x => x.Discarded) }),
                content,
                interests,
                newsByTopic,
                topSources,
                community
            });
        });
    }

    private static NpgsqlCommand Command(NpgsqlConnection conn, string sql, object[] args)
    {
        var cmd = new NpgsqlCommand(sql, conn);
        foreach (var a in args) cmd.Parameters.Add(new NpgsqlParameter { Value = a is DateTimeOffset d ? d.ToUniversalTime() : a });
        return cmd;
    }

    private static async Task<List<T>> ListAsync<T>(NpgsqlConnection conn, string sql, Func<NpgsqlDataReader, T> map, CancellationToken ct, params object[] args)
    {
        await using var cmd = Command(conn, sql, args);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        var list = new List<T>();
        while (await r.ReadAsync(ct)) list.Add(map(r));
        return list;
    }

    private static async Task<T> RowAsync<T>(NpgsqlConnection conn, string sql, Func<NpgsqlDataReader, T> map, CancellationToken ct, params object[] args) =>
        (await ListAsync(conn, sql, map, ct, args)).Single();

    private static async Task<Dictionary<DateOnly, int>> SeriesAsync(NpgsqlConnection conn, string sql, DateTimeOffset since, CancellationToken ct) =>
        (await ListAsync(conn, sql, r => (Day: DateOnly.FromDateTime(r.GetDateTime(0)), Count: r.GetInt32(1)), ct, since, TimeZone))
            .ToDictionary(x => x.Day, x => x.Count);
}
