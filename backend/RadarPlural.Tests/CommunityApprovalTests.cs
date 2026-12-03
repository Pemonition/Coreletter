using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Npgsql;
using RadarPlural.Api;

namespace RadarPlural.Tests;

[Collection("postgres")]
public class CommunityApprovalTests(PostgresFixture pg) : IAsyncLifetime
{
    private const string Password = "FictionalReview123!";
    private async Task ResetAsync() => await pg.ExecAsync("""DELETE FROM "Posts"; DELETE FROM "Members";""");
    public Task InitializeAsync() => ResetAsync();
    public Task DisposeAsync() => ResetAsync();
    private string Connection()
    {
        using var c = pg.Db.CreateConnection();
        return new NpgsqlConnectionStringBuilder(DatabaseUrl.ToNpgsql(Environment.GetEnvironmentVariable("INTEGRATION_DATABASE_URL")!)) { Database = c.Database }.ConnectionString;
    }
    private async Task<HttpClient> MemberAsync(ApiServer api, bool admin = false)
    {
        var client = api.CreateClient();
        var email = $"review-{Guid.NewGuid():N}@example.invalid";
        var response = await client.PostAsJsonAsync("/api/auth/register", new { email, password = Password, displayName = "Pessoa fictícia" });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        if (admin)
        {
            await pg.ExecAsync("""UPDATE "Members" SET "IsAdmin" = true WHERE "Email" = $1""", email);
            Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/auth/login", new { email, password = Password })).StatusCode);
        }
        return client;
    }
    private static async Task<Guid> SubmitAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/posts", new { url = "https://example.org/review", title = "Descoberta fictícia", topic = "Esportes", type = "article", comment = "Contexto fictício" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("pending", body.RootElement.GetProperty("moderationStatus").GetString());
        return body.RootElement.GetProperty("id").GetGuid();
    }
    private static async Task<int> TotalAsync(HttpClient client, string path)
    {
        var response = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return body.RootElement.GetProperty("total").GetInt32();
    }

    [IntegrationFact]
    public async Task SubmissionIsPrivateUntilExplicitApprovalAndCannotBeLikedOrSaved()
    {
        await using var api = await ApiServer.StartAsync(Connection());
        using var author = await MemberAsync(api);
        using var other = await MemberAsync(api);
        using var admin = await MemberAsync(api, true);
        using var anonymous = api.CreateClient();
        var id = await SubmitAsync(author);
        Assert.Equal(0, await TotalAsync(anonymous, "/api/posts"));
        Assert.Equal(1, await TotalAsync(author, "/api/posts/mine"));
        Assert.Equal(0, await TotalAsync(other, "/api/posts/mine"));
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsync($"/api/posts/{id}/save", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsync($"/api/likes/post/{id}", null)).StatusCode);
        Assert.Equal(1, await TotalAsync(admin, "/api/moderation/submissions"));
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/api/moderation/submissions/{id}/decision", new { decision = "approved" })).StatusCode);
        Assert.Equal(1, await TotalAsync(anonymous, "/api/posts"));
        Assert.Equal(HttpStatusCode.NoContent, (await other.PutAsync($"/api/posts/{id}/save", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await other.PutAsync($"/api/likes/post/{id}", null)).StatusCode);
    }

    [IntegrationFact]
    public async Task RejectionRequiresReasonAndOnlyAuthorSeesFeedback()
    {
        await using var api = await ApiServer.StartAsync(Connection());
        using var author = await MemberAsync(api);
        using var admin = await MemberAsync(api, true);
        using var other = await MemberAsync(api);
        var id = await SubmitAsync(author);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/api/moderation/submissions/{id}/decision", new { decision = "rejected", reason = " " })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/api/moderation/submissions/{id}/decision", new { decision = "rejected", reason = "Conteúdo fora do recorte da comunidade." })).StatusCode);
        var own = await author.GetFromJsonAsync<JsonElement>("/api/posts/mine");
        var item = Assert.Single(own.GetProperty("items").EnumerateArray());
        Assert.Equal("rejected", item.GetProperty("moderationStatus").GetString());
        Assert.Contains("recorte", item.GetProperty("moderationReason").GetString());
        Assert.Equal(0, await TotalAsync(other, "/api/posts/mine"));
        Assert.Equal(0, await TotalAsync(other, "/api/posts"));
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/moderation/submissions/{id}/decision", new { decision = "approved" })).StatusCode);
    }

    [IntegrationFact]
    public async Task ReviewRequiresActiveAdministratorAndAdminSubmissionAlsoStartsPending()
    {
        await using var api = await ApiServer.StartAsync(Connection());
        using var reader = await MemberAsync(api);
        using var admin = await MemberAsync(api, true);
        using var anonymous = api.CreateClient();
        var id = await SubmitAsync(admin);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/posts/mine")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await reader.GetAsync("/api/moderation/submissions")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await reader.PutAsJsonAsync($"/api/moderation/submissions/{id}/decision", new { decision = "approved" })).StatusCode);
        await pg.ExecAsync("""UPDATE "Members" SET "IsAdmin" = false""");
        Assert.Equal(HttpStatusCode.Forbidden, (await admin.GetAsync("/api/moderation/submissions")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await admin.PutAsJsonAsync($"/api/moderation/submissions/{id}/decision", new { decision = "approved" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await admin.GetAsync("/api/moderation/reports")).StatusCode);
    }
}
