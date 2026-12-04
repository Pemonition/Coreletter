using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Npgsql;
using RadarPlural.Api;

namespace RadarPlural.Tests;

// Regras puras do lote de ids (sem banco).
public class LikeIdParsingTests
{
    [Fact]
    public void AcceptsDistinctGuidsAndIgnoresDuplicatesAndSpaces()
    {
        var a = Guid.NewGuid();
        var b = Guid.NewGuid();
        var parsed = LikeEndpoints.ParseIds($" {a} , {b},{a} ");
        Assert.Equal(new[] { a, b }, parsed);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("nao-e-guid")]
    [InlineData("00000000-0000-0000-0000-000000000001,xyz")]
    public void RejectsEmptyOrInvalidInput(string? ids) => Assert.Null(LikeEndpoints.ParseIds(ids));

    [Fact]
    public void RejectsMoreThanTheLimit()
    {
        var tooMany = string.Join(",", Enumerable.Range(0, LikeEndpoints.MaxIds + 1).Select(_ => Guid.NewGuid()));
        Assert.Null(LikeEndpoints.ParseIds(tooMany));
        var limit = string.Join(",", Enumerable.Range(0, LikeEndpoints.MaxIds).Select(_ => Guid.NewGuid()));
        Assert.Equal(LikeEndpoints.MaxIds, LikeEndpoints.ParseIds(limit)!.Count);
    }
}

[Collection("postgres")]
public class LikesTests(PostgresFixture pg)
{
    private async Task ResetAsync() => await pg.ExecAsync("""
        DELETE FROM "ContentLikes";
        DELETE FROM "FeedItems";
        DELETE FROM "Stories";
        DELETE FROM "Members";
        """);

    private string ApiConnectionString()
    {
        var baseCs = DatabaseUrl.ToNpgsql(Environment.GetEnvironmentVariable("INTEGRATION_DATABASE_URL")!);
        using var conn = pg.Db.CreateConnection();
        return new NpgsqlConnectionStringBuilder(baseCs) { Database = conn.Database }.ConnectionString;
    }

    private static async Task<HttpClient> MemberAsync(ApiServer api, string name)
    {
        var client = api.CreateClient();
        var register = await client.PostAsJsonAsync("/api/auth/register", new
        {
            email = $"{name}-{Guid.NewGuid():N}@example.invalid",
            password = "SenhaDeTeste123!",
            displayName = name
        });
        Assert.Equal(HttpStatusCode.OK, register.StatusCode);
        return client;
    }

    private static async Task<(int Count, bool Liked)> StateAsync(HttpResponseMessage response, Guid id)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var root = doc.RootElement;
        if (root.TryGetProperty("items", out var items))
        {
            var item = items.EnumerateArray().Single(x => x.GetProperty("id").GetGuid() == id);
            return (item.GetProperty("count").GetInt32(), item.GetProperty("liked").GetBoolean());
        }
        return (root.GetProperty("count").GetInt32(), root.GetProperty("liked").GetBoolean());
    }

    [IntegrationFact]
    public async Task ReadIsPublicAndValidatesInput()
    {
        await ResetAsync();
        var story = await pg.SeedStoryAsync();
        await using var api = await ApiServer.StartAsync(ApiConnectionString());
        using var anonymous = api.CreateClient();

        var state = await StateAsync(await anonymous.GetAsync($"/api/likes?kind=story&ids={story}"), story);
        Assert.Equal((0, false), state);

        Assert.Equal(HttpStatusCode.BadRequest, (await anonymous.GetAsync($"/api/likes?kind=outro&ids={story}")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await anonymous.GetAsync("/api/likes?kind=story&ids=xyz")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await anonymous.GetAsync("/api/likes?kind=story")).StatusCode);
    }

    [IntegrationFact]
    public async Task WritingRequiresLogin()
    {
        await ResetAsync();
        var story = await pg.SeedStoryAsync();
        await using var api = await ApiServer.StartAsync(ApiConnectionString());
        using var anonymous = api.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.PutAsync($"/api/likes/story/{story}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.DeleteAsync($"/api/likes/story/{story}")).StatusCode);
    }

    [IntegrationFact]
    public async Task LikeIsIdempotentCountedPerPersonAndReversible()
    {
        await ResetAsync();
        var story = await pg.SeedStoryAsync();
        await using var api = await ApiServer.StartAsync(ApiConnectionString());
        using var ana = await MemberAsync(api, "ana");
        using var bia = await MemberAsync(api, "bia");
        using var anonymous = api.CreateClient();

        Assert.Equal((1, true), await StateAsync(await ana.PutAsync($"/api/likes/story/{story}", null), story));
        Assert.Equal((1, true), await StateAsync(await ana.PutAsync($"/api/likes/story/{story}", null), story)); // repetir não soma
        Assert.Equal((2, true), await StateAsync(await bia.PutAsync($"/api/likes/story/{story}", null), story));

        // Cada pessoa enxerga a própria curtida; visitante só vê a contagem.
        Assert.Equal((2, true), await StateAsync(await ana.GetAsync($"/api/likes?kind=story&ids={story}"), story));
        Assert.Equal((2, false), await StateAsync(await anonymous.GetAsync($"/api/likes?kind=story&ids={story}"), story));

        Assert.Equal((1, false), await StateAsync(await ana.DeleteAsync($"/api/likes/story/{story}"), story));
        Assert.Equal((1, false), await StateAsync(await ana.DeleteAsync($"/api/likes/story/{story}"), story)); // idempotente
        Assert.Equal((1, true), await StateAsync(await bia.GetAsync($"/api/likes?kind=story&ids={story}"), story));
    }

    [IntegrationFact]
    public async Task UnknownTargetsAndKindsAreNotFound()
    {
        await ResetAsync();
        await using var api = await ApiServer.StartAsync(ApiConnectionString());
        using var ana = await MemberAsync(api, "ana");

        Assert.Equal(HttpStatusCode.NotFound, (await ana.PutAsync($"/api/likes/story/{Guid.NewGuid()}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await ana.PutAsync($"/api/likes/news/{Guid.NewGuid()}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await ana.PutAsync($"/api/likes/post/{Guid.NewGuid()}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await ana.PutAsync($"/api/likes/video/{Guid.NewGuid()}", null)).StatusCode);
    }

    [IntegrationFact]
    public async Task LikesDisappearWhenTheMemberIsDeleted()
    {
        await ResetAsync();
        var story = await pg.SeedStoryAsync();
        await using var api = await ApiServer.StartAsync(ApiConnectionString());
        using var ana = await MemberAsync(api, "ana");
        await StateAsync(await ana.PutAsync($"/api/likes/story/{story}", null), story);
        Assert.Equal(1L, await pg.ScalarAsync<long>("""SELECT COUNT(*) FROM "ContentLikes" """));

        await pg.ExecAsync("""DELETE FROM "Members" """);
        Assert.Equal(0L, await pg.ScalarAsync<long>("""SELECT COUNT(*) FROM "ContentLikes" """)); // FK em cascata
    }
}
