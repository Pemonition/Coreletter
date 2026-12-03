using System.Globalization;
using System.Security.Claims;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;

namespace RadarPlural.Api;

public sealed record NewsReferenceResult(string Text, string Standard, bool NeedsReview, string[] MissingFields, string[] Warnings);

public static class NewsReference
{
    private static readonly string[] Months = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
    private static readonly HashSet<string> Articles = new(StringComparer.OrdinalIgnoreCase)
    {
        "a", "o", "as", "os", "um", "uma", "uns", "umas", "the", "an",
        "el", "la", "los", "las", "un", "una", "unos", "unas", "le", "les", "une", "des"
    };

    public static NewsReferenceResult Format(FeedItem item, DateOnly accessedOn)
    {
        // The pipeline does not collect bylines: never silently treat the vehicle as author.
        var missing = new List<string> { "authorship", "publicationPlace", "publicationDetails" };
        var warnings = new List<string>
        {
            "Autoria não coletada: confira a assinatura na fonte. A entrada foi feita pelo título, sem atribuir autoria ao veículo.",
            "Local, seção, edição e paginação não coletados: revise a referência na fonte antes do uso acadêmico.",
            "A data de acesso foi informada por você; o Coreletter não acessou a página original."
        };
        var title = Clean(item.Title);
        if (title.Length == 0) { title = "[título não informado]"; missing.Add("title"); }
        var words = title.Split(' ');
        var uppercase = words.Length > 1 && Articles.Contains(words[0]) ? 2 : 1;
        for (var i = 0; i < uppercase; i++) words[i] = words[i].ToUpperInvariant();
        title = string.Join(' ', words);
        if (!title.EndsWith('.') && !title.EndsWith('?') && !title.EndsWith('!')) title += ".";
        var source = Clean(item.SourceName);
        if (source.Length == 0) { source = "[veículo não informado]"; missing.Add("sourceName"); }
        var publication = item.PublishedAt is { } published
            ? Date(DateOnly.FromDateTime(published.UtcDateTime))
            : "[data de publicação não informada]";
        if (item.PublishedAt is null)
        {
            missing.Add("publishedAt");
            warnings.Add("Data de publicação ausente. O marcador precisa ser substituído após consulta à fonte; a data de coleta não foi usada como publicação.");
        }
        return new NewsReferenceResult(
            $"{title} {source}, [S. l.], {publication}. Disponível em: {item.Url}. Acesso em: {Date(accessedOn)}.",
            "ABNT NBR 6023:2025", true, missing.ToArray(), warnings.ToArray());
    }

    private static string Clean(string value) => Regex.Replace(value, @"\s+", " ").Trim();
    private static string Date(DateOnly date) => $"{date.Day} {Months[date.Month - 1]} {date.Year}";
}

public static class NewsReferenceEndpoints
{
    public static void MapNewsReferences(this WebApplication app)
    {
        app.MapGet("/api/news/{id:guid}/reference", async (Guid id, string? accessedOn, HttpContext ctx, AppDb db, TimeProvider clock, CancellationToken ct) =>
        {
            ctx.Response.Headers.CacheControl = "no-store";
            ctx.Response.Headers.Vary = "Cookie";
            if (!Guid.TryParse(ctx.User.FindFirstValue(ClaimTypes.NameIdentifier), out var memberId)) return Results.Unauthorized();
            var member = await db.Members.AsNoTracking().SingleOrDefaultAsync(x => x.Id == memberId, ct);
            if (member is null) return Results.Unauthorized();
            if (member.PlanId != "plus") return Results.Json(new { code = "plus_required", error = "Referências ABNT estão disponíveis no plano Plus. Conheça os planos." }, statusCode: 403);
            if (!DateOnly.TryParseExact(accessedOn, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date)
                || date.Year < 1900 || date > DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime).AddDays(1))
                return Results.BadRequest(new { error = "Informe a data em que você acessou a fonte, no formato AAAA-MM-DD." });
            var item = await db.FeedItems.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id && x.Status == "triado", ct);
            if (item is null) return Results.NotFound();
            if (!Uri.TryCreate(item.Url, UriKind.Absolute, out var url) || url.Scheme is not ("https" or "http") || !string.IsNullOrEmpty(url.UserInfo))
                return Results.UnprocessableEntity(new { error = "A notícia não tem um link válido para referência." });
            return Results.Ok(NewsReference.Format(item, date));
        }).RequireAuthorization().RequireRateLimiting("api");
    }
}
