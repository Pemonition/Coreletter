using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Npgsql;
using RadarPlural.Api;

namespace RadarPlural.Tests;

public class NewsReferenceFormattingTests
{
    [Fact]
    public void UsesStoredHeadlineVehiclePublicationAndUserConfirmedAccessDate()
    {
        var item = new FeedItem { Title = "O futuro da ciência", SourceName = "Jornal Exemplo", Url = "https://example.invalid/noticia", PublishedAt = new DateTimeOffset(2026, 11, 21, 10, 0, 0, TimeSpan.Zero) };
        var result = NewsReference.Format(item, new DateOnly(2026, 12, 3));
        Assert.Equal("O FUTURO da ciência. Jornal Exemplo, [S. l.], 21 nov. 2026. Disponível em: https://example.invalid/noticia. Acesso em: 3 dez. 2026.", result.Text);
        Assert.Equal("ABNT NBR 6023:2025", result.Standard);
        Assert.True(result.NeedsReview);
        Assert.Contains("autoria", string.Join(' ', result.Warnings), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void NeverSubstitutesCollectionDateForUnknownPublicationDate()
    {
        var result = NewsReference.Format(new FeedItem { Title = "Ciência avança", SourceName = "Portal", Url = "https://example.invalid/a", CollectedAt = new DateTimeOffset(1999, 1, 1, 0, 0, 0, TimeSpan.Zero) }, new DateOnly(2026, 12, 3));
        Assert.Contains("[data de publicação não informada]", result.Text);
        Assert.DoesNotContain("1999", result.Text);
        Assert.Contains("publishedAt", result.MissingFields);
    }

    [Theory]
    [InlineData("maio", 5)]
    [InlineData("set.", 9)]
    [InlineData("dez.", 12)]
    public void FormatsPortugueseMonthsIndependentlyOfServerCulture(string month, int number)
    {
        var result = NewsReference.Format(new FeedItem { Title = "Teste", SourceName = "Portal", Url = "https://example.invalid/a" }, new DateOnly(2026, number, 7));
        Assert.EndsWith($"Acesso em: 7 {month} 2026.", result.Text);
    }
}

[Collection("postgres")]
public class NewsReferenceIntegrationTests(PostgresFixture pg)
{
    [IntegrationFact]
    public async Task OnlyCurrentPlusMembersCanGenerateStoredVisibleNewsReferences()
    {
        var item = Guid.NewGuid();
        await pg.ExecAsync("""
            INSERT INTO "FeedItems" ("Id", "SourceId", "SourceName", "Topic", "Url", "Title", "Summary", "CollectedAt", "Status", "Flags")
            VALUES ($1, 'fixture', 'Jornal Exemplo', 'tecnologia', 'https://example.invalid/noticia', 'O futuro da ciência', '', now(), 'triado', '')
            """, item);
        using var connection = pg.Db.CreateConnection();
        var cs = new NpgsqlConnectionStringBuilder(DatabaseUrl.ToNpgsql(Environment.GetEnvironmentVariable("INTEGRATION_DATABASE_URL")!)) { Database = connection.Database }.ConnectionString;
        await using var api = await ApiServer.StartAsync(cs);
        using var client = api.CreateClient();
        var path = $"/api/news/{item}/reference?accessedOn=2026-12-03";
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(path)).StatusCode);
        var registration = await client.PostAsJsonAsync("/api/auth/register", new { email = $"reference-{Guid.NewGuid():N}@example.invalid", password = "FictionalPassword123!", displayName = "Reference test" });
        Assert.Equal(HttpStatusCode.OK, registration.StatusCode);
        using var registered = JsonDocument.Parse(await registration.Content.ReadAsStringAsync());
        var memberId = registered.RootElement.GetProperty("id").GetGuid();
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(path + "&planId=plus")).StatusCode);
        await pg.ExecAsync("""UPDATE "Members" SET "PlanId" = 'plus' WHERE "Id" = $1""", memberId);
        var response = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var reference = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Contains("Jornal Exemplo", reference.RootElement.GetProperty("text").GetString());
        Assert.Contains("[data de publicação não informada]", reference.RootElement.GetProperty("text").GetString());
        Assert.True(reference.RootElement.GetProperty("needsReview").GetBoolean());
        Assert.Contains("no-store", response.Headers.CacheControl?.ToString());
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync($"/api/news/{item}/reference")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync($"/api/news/{item}/reference?accessedOn=invalid")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync($"/api/news/{item}/reference?accessedOn=9999-12-31")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/news/{Guid.NewGuid()}/reference?accessedOn=2026-12-03")).StatusCode);
        await pg.ExecAsync("""UPDATE "FeedItems" SET "Status" = 'descartado' WHERE "Id" = $1""", item);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync(path)).StatusCode);
        await pg.ExecAsync("""UPDATE "Members" SET "PlanId" = 'free' WHERE "Id" = $1""", memberId);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(path)).StatusCode);
    }
}
