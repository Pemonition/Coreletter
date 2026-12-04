using System.Security.Claims;
using Microsoft.EntityFrameworkCore;

namespace RadarPlural.Api;

// Curtida de um conteúdo por uma pessoa. Um registro por (membro, tipo, alvo): curtir duas vezes não conta duas vezes.
// Kind: "story" (história corroborada), "news" (notícia da linha do tempo) ou "post" (descoberta da comunidade).
// TargetId não tem chave estrangeira porque aponta para três tabelas diferentes; a existência é validada ao curtir
// e a leitura só devolve contagem para os ids pedidos (curtidas órfãs não aparecem em lugar nenhum).
public sealed class ContentLike
{
    public Guid MemberId { get; set; }
    public string Kind { get; set; } = "";
    public Guid TargetId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

// Curtidas: leitura pública (contagem) + escrita autenticada. Contrato em API.md ("Curtidas v1").
public static class LikeEndpoints
{
    public const int MaxIds = 50;
    public static readonly string[] Kinds = ["story", "news", "post"];

    public static void MapLikes(this WebApplication app)
    {
        // Lote: o front pergunta pelos cards que acabou de renderizar, sem mexer nas listagens existentes.
        app.MapGet("/api/likes", async (HttpContext ctx, AppDb db, string? kind, string? ids, CancellationToken ct) =>
        {
            if (kind is null || !Kinds.Contains(kind)) return Error("kind deve ser story, news ou post.");
            var list = ParseIds(ids);
            if (list is null) return Error($"ids deve ter de 1 a {MaxIds} identificadores válidos separados por vírgula.");

            var visible = kind == "post"
                ? await db.Posts.Where(p => list.Contains(p.Id) && !p.Hidden && p.ModerationStatus == PublicationStatus.Approved).Select(p => p.Id).ToListAsync(ct)
                : list;
            var counts = await db.ContentLikes.AsNoTracking()
                .Where(x => x.Kind == kind && visible.Contains(x.TargetId))
                .GroupBy(x => x.TargetId)
                .Select(g => new { Id = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Id, x => x.Count, ct);
            // Visitante sem login vê só a contagem; "liked" fica false.
            var mine = new List<Guid>();
            if (ctx.User.Identity?.IsAuthenticated == true)
            {
                var memberId = MemberId(ctx);
                mine = await db.ContentLikes.AsNoTracking()
                    .Where(x => x.Kind == kind && x.MemberId == memberId && visible.Contains(x.TargetId))
                    .Select(x => x.TargetId)
                    .ToListAsync(ct);
            }
            return Results.Ok(new
            {
                items = list.Select(id => new { id, count = counts.GetValueOrDefault(id), liked = mine.Contains(id) })
            });
        }).RequireRateLimiting("api");

        // Idempotente: repetir devolve o mesmo estado. 404 se o alvo não existe (ou foi ocultado/descartado).
        app.MapPut("/api/likes/{kind}/{id:guid}", async (string kind, Guid id, HttpContext ctx, AppDb db, CancellationToken ct) =>
        {
            if (!Kinds.Contains(kind) || !await TargetExistsAsync(db, kind, id, ct)) return Results.NotFound();
            var memberId = MemberId(ctx);
            if (!await db.Members.AsNoTracking().AnyAsync(x => x.Id == memberId, ct)) return Results.Unauthorized();
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO \"ContentLikes\" (\"MemberId\", \"Kind\", \"TargetId\", \"CreatedAt\") VALUES ({memberId}, {kind}, {id}, {DateTimeOffset.UtcNow}) ON CONFLICT DO NOTHING", ct);
            return Results.Ok(await StateAsync(db, kind, id, memberId, ct));
        }).RequireAuthorization().RequireRateLimiting("api");

        // Descurtir também é idempotente (e funciona para alvo que já sumiu).
        app.MapDelete("/api/likes/{kind}/{id:guid}", async (string kind, Guid id, HttpContext ctx, AppDb db, CancellationToken ct) =>
        {
            if (!Kinds.Contains(kind)) return Results.NotFound();
            var memberId = MemberId(ctx);
            await db.ContentLikes.Where(x => x.Kind == kind && x.TargetId == id && x.MemberId == memberId).ExecuteDeleteAsync(ct);
            return Results.Ok(await StateAsync(db, kind, id, memberId, ct));
        }).RequireAuthorization().RequireRateLimiting("api");
    }

    // Aceita de 1 a MaxIds GUIDs distintos separados por vírgula; qualquer valor inválido invalida o pedido inteiro.
    public static List<Guid>? ParseIds(string? ids)
    {
        if (string.IsNullOrWhiteSpace(ids)) return null;
        var parts = ids.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (parts.Length == 0 || parts.Length > MaxIds) return null;
        var result = new List<Guid>(parts.Length);
        foreach (var part in parts)
        {
            if (!Guid.TryParse(part, out var id)) return null;
            if (!result.Contains(id)) result.Add(id);
        }
        return result;
    }

    private static Guid MemberId(HttpContext ctx) => Guid.Parse(ctx.User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    private static IResult Error(string message) => Results.BadRequest(new { error = message });

    private static Task<bool> TargetExistsAsync(AppDb db, string kind, Guid id, CancellationToken ct) => kind switch
    {
        "story" => db.Stories.AsNoTracking().AnyAsync(x => x.Id == id, ct),
        "news" => db.FeedItems.AsNoTracking().AnyAsync(x => x.Id == id && x.Status == "triado", ct),
        _ => db.Posts.AsNoTracking().AnyAsync(x => x.Id == id && !x.Hidden && x.ModerationStatus == PublicationStatus.Approved, ct),
    };

    private static async Task<object> StateAsync(AppDb db, string kind, Guid id, Guid memberId, CancellationToken ct)
    {
        if (kind == "post" && !await TargetExistsAsync(db, kind, id, ct)) return new { id, count = 0, liked = false };
        var count = await db.ContentLikes.AsNoTracking().CountAsync(x => x.Kind == kind && x.TargetId == id, ct);
        var liked = await db.ContentLikes.AsNoTracking().AnyAsync(x => x.Kind == kind && x.TargetId == id && x.MemberId == memberId, ct);
        return new { id, count, liked };
    }
}
