using System.Security.Claims;
using Microsoft.EntityFrameworkCore;

namespace RadarPlural.Api;

public static class PublicationStatus
{
    public const string Pending = "pending", Approved = "approved", Rejected = "rejected";
}

public sealed record PublicationDecision(string? Decision, string? Reason);

public static class CommunityModeration
{
    public static async Task<bool> IsActiveAdminAsync(HttpContext context, AppDb db)
    {
        return Guid.TryParse(context.User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            && await db.Members.AsNoTracking().AnyAsync(m => m.Id == id && m.IsAdmin);
    }

    public static object AuthorDto(Post p) => new
    {
        p.Id, p.Url, p.Title, p.Topic, p.Type, p.Comment, p.AuthorId, p.AuthorName, p.CreatedAt,
        p.ModerationStatus, p.ModerationReason, p.ReviewedAt, p.Hidden, isSaved = false
    };

    public static void MapCommunityModeration(this WebApplication app)
    {
        app.MapGet("/api/posts/mine", async (HttpContext ctx, AppDb db, int page = 1, int pageSize = 20, CancellationToken ct = default) =>
        {
            if (page < 1 || page > 100000) return Results.BadRequest(new { error = "Página inválida." });
            pageSize = Math.Clamp(pageSize, 1, 50);
            var id = Guid.Parse(ctx.User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var q = db.Posts.AsNoTracking().Where(p => p.AuthorId == id);
            var total = await q.CountAsync(ct);
            var posts = await q.OrderByDescending(p => p.CreatedAt).ThenBy(p => p.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
            return Results.Ok(new { items = posts.Select(AuthorDto), page, pageSize, total });
        }).RequireAuthorization().RequireRateLimiting("api");

        var moderation = app.MapGroup("/api/moderation/submissions")
            .RequireAuthorization(p => p.RequireRole("admin")).RequireRateLimiting("api")
            .AddEndpointFilter(async (ctx, next) =>
            {
                if (!await IsActiveAdminAsync(ctx.HttpContext, ctx.HttpContext.RequestServices.GetRequiredService<AppDb>()))
                    return Results.StatusCode(403);
                return await next(ctx);
            });

        moderation.MapGet("", async (AppDb db, string status = "pending", int page = 1, int pageSize = 20, CancellationToken ct = default) =>
        {
            if (status is not (PublicationStatus.Pending or PublicationStatus.Approved or PublicationStatus.Rejected) || page < 1 || page > 100000)
                return Results.BadRequest(new { error = "Estado ou página inválidos." });
            pageSize = Math.Clamp(pageSize, 1, 50);
            var q = db.Posts.AsNoTracking().Where(p => p.ModerationStatus == status && !p.Hidden);
            var total = await q.CountAsync(ct);
            var posts = await q.OrderBy(p => p.CreatedAt).ThenBy(p => p.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
            return Results.Ok(new { items = posts.Select(AuthorDto), page, pageSize, total });
        });

        moderation.MapPut("/{id:guid}/decision", async (Guid id, PublicationDecision input, HttpContext ctx, AppDb db, CancellationToken ct) =>
        {
            if (input.Decision is not (PublicationStatus.Approved or PublicationStatus.Rejected))
                return Results.BadRequest(new { error = "Escolha approved ou rejected." });
            var reason = input.Reason?.Trim();
            if (input.Decision == PublicationStatus.Rejected && (string.IsNullOrWhiteSpace(reason) || reason.Length is < 5 or > 1000))
                return Results.BadRequest(new { error = "Informe motivo da recusa com 5 a 1000 caracteres." });
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var post = await db.Posts.FromSqlInterpolated($"SELECT * FROM \"Posts\" WHERE \"Id\" = {id} FOR UPDATE").SingleOrDefaultAsync(ct);
            if (post is null) return Results.NotFound();
            if (post.ModerationStatus != PublicationStatus.Pending || post.Hidden)
                return Results.Conflict(new { error = "Esta publicação já foi revisada ou ocultada. Atualize a fila.", code = "ja_revisada" });
            post.ModerationStatus = input.Decision;
            post.ModerationReason = input.Decision == PublicationStatus.Rejected ? reason : null;
            post.ReviewedAt = DateTimeOffset.UtcNow;
            post.ReviewedBy = Guid.Parse(ctx.User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return Results.NoContent();
        });
    }
}
