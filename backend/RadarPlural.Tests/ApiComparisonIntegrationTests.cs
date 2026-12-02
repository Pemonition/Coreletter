using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Npgsql;
using RadarPlural.Api;

namespace RadarPlural.Tests;

[Collection("postgres")]
public class ApiComparisonIntegrationTests(PostgresFixture pg)
{
    private async Task ResetAsync() => await pg.ExecAsync("""
        DELETE FROM "StoryAudits";
        DELETE FROM "UsageReservations";
        DELETE FROM "UsageMonths";
        DELETE FROM "FeedItems";
        DELETE FROM "Stories";
        DELETE FROM "Members";
        """);

    private async Task<Guid> SeedCorroboratedStoryAsync(string slug)
    {
        var storyId = await pg.SeedStoryAsync();
        var now = DateTimeOffset.UtcNow;
        for (var i = 1; i <= 2; i++)
        {
            await pg.ExecAsync("""
                INSERT INTO "FeedItems" ("Id", "SourceId", "SourceName", "Topic", "Url", "Title", "Summary", "PublishedAt", "CollectedAt", "Status", "Flags", "StoryId")
                VALUES ($1, $2, $3, 'tecnologia', $4, $5, $6, $7, $7, 'triado', '', $8)
                """,
                Guid.NewGuid(),
                $"fonte-{slug}-{i}",
                $"Fonte {i}",
                $"https://fonte{i}.example.invalid/{slug}/{Guid.NewGuid():N}",
                $"Aurora apresenta projeto {slug} com {i * 100} testes",
                $"Resumo fictício do projeto {slug} com {i * 100} testes.",
                now.AddMinutes(-i),
                storyId);
        }
        return storyId;
    }

    private string ApiConnectionString()
    {
        var baseCs = DatabaseUrl.ToNpgsql(Environment.GetEnvironmentVariable("INTEGRATION_DATABASE_URL")!);
        using var conn = pg.Db.CreateConnection();
        return new NpgsqlConnectionStringBuilder(baseCs) { Database = conn.Database }.ConnectionString;
    }

    [IntegrationFact]
    public async Task ReusedIdempotencyKeyAcrossDifferentStoriesReturns409ProblemDetails()
    {
        await ResetAsync();
        var storyA = await SeedCorroboratedStoryAsync("a");
        var storyB = await SeedCorroboratedStoryAsync("b");

        await using var api = await ApiServer.StartAsync(ApiConnectionString());
        using var client = api.CreateClient();

        var register = await client.PostAsJsonAsync("/api/auth/register", new
        {
            email = $"d1-{Guid.NewGuid():N}@example.invalid",
            password = "SenhaDeTeste123!",
            displayName = "Teste D1"
        });
        Assert.Equal(HttpStatusCode.OK, register.StatusCode);

        var key = Guid.NewGuid().ToString();
        using var firstReq = new HttpRequestMessage(HttpMethod.Post, "/api/comparisons")
        {
            Content = JsonContent.Create(new { storyId = storyA })
        };
        firstReq.Headers.Add("Idempotency-Key", key);
        var first = await client.SendAsync(firstReq);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);

        using var secondReq = new HttpRequestMessage(HttpMethod.Post, "/api/comparisons")
        {
            Content = JsonContent.Create(new { storyId = storyB })
        };
        secondReq.Headers.Add("Idempotency-Key", key);
        var second = await client.SendAsync(secondReq);

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal("application/problem+json", second.Content.Headers.ContentType?.MediaType);
        using var body = JsonDocument.Parse(await second.Content.ReadAsStringAsync());
        Assert.Equal(409, body.RootElement.GetProperty("status").GetInt32());
        Assert.Equal("chave_reutilizada", body.RootElement.GetProperty("code").GetString());
    }

    [IntegrationTheory]
    [InlineData("ia")]
    [InlineData("esportes")]
    public async Task PersonalizedFeedUsesOwnInterestsAndReturnsStoredVideoMetadata(string interest)
    {
        await ResetAsync();
        var generalStory = await SeedCorroboratedStoryAsync("general");
        var iaStory = await SeedCorroboratedStoryAsync("ia");
        await pg.ExecAsync("UPDATE \"Stories\" SET \"Topic\" = $2 WHERE \"Id\" = $1", iaStory, interest);
        await pg.ExecAsync("UPDATE \"FeedItems\" SET \"Topic\" = $2 WHERE \"StoryId\" = $1", iaStory, interest);

        await using var api = await ApiServer.StartAsync(ApiConnectionString());
        using var client = api.CreateClient();

        var catalog = await client.GetAsync("/api/topics");
        Assert.Equal(HttpStatusCode.OK, catalog.StatusCode);
        using (var body = JsonDocument.Parse(await catalog.Content.ReadAsStringAsync()))
            Assert.Contains(body.RootElement.GetProperty("items").EnumerateArray(), item => item.GetProperty("id").GetString() == interest);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/me/interests")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/me/feed")).StatusCode);

        var register = await client.PostAsJsonAsync("/api/auth/register", new
        {
            email = $"feed-{Guid.NewGuid():N}@example.invalid",
            password = "SenhaDeTeste123!",
            displayName = "Feed Teste"
        });
        Assert.Equal(HttpStatusCode.OK, register.StatusCode);

        using (var empty = JsonDocument.Parse(await (await client.GetAsync("/api/me/interests")).Content.ReadAsStringAsync()))
            Assert.Empty(empty.RootElement.GetProperty("topics").EnumerateArray());

        var update = await client.PutAsJsonAsync("/api/me/interests", new { topics = new[] { $" {interest.ToUpperInvariant()} ", interest } });
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        using (var body = JsonDocument.Parse(await update.Content.ReadAsStringAsync()))
        {
            var topics = body.RootElement.GetProperty("topics").EnumerateArray().Select(x => x.GetString()).ToArray();
            Assert.Equal(new string?[] { interest }, topics);
        }

        using (var feed = JsonDocument.Parse(await (await client.GetAsync("/api/me/feed")).Content.ReadAsStringAsync()))
        {
            Assert.Equal("interests", feed.RootElement.GetProperty("mode").GetString());
            var items = feed.RootElement.GetProperty("items").EnumerateArray().ToArray();
            var story = Assert.Single(items);
            Assert.Equal(iaStory.ToString(), story.GetProperty("id").GetString());
            Assert.Equal("not_generated", story.GetProperty("video").GetProperty("status").GetString());
        }

        var videoBytes = new byte[] { 0, 0, 0, 24, 102, 116, 121, 112 };
        await pg.ExecAsync("""
            INSERT INTO "StoryVideoAssets" ("StoryId", "Status", "AssetUrl", "ContentType", "Content", "DurationSeconds", "Transcript", "GeneratedAt")
            VALUES ($1, 'ready', $2, 'video/mp4', $3, 24, 'Manchetes de teste', $4)
            """, iaStory, $"/api/videos/{iaStory:D}", videoBytes, DateTimeOffset.UtcNow);

        using (var feed = JsonDocument.Parse(await (await client.GetAsync("/api/me/feed")).Content.ReadAsStringAsync()))
        {
            var story = Assert.Single(feed.RootElement.GetProperty("items").EnumerateArray());
            var video = story.GetProperty("video");
            Assert.Equal("ready", video.GetProperty("status").GetString());
            Assert.Equal($"/api/videos/{iaStory:D}", video.GetProperty("url").GetString());
            Assert.Equal(24, video.GetProperty("durationSeconds").GetInt32());
        }

        var asset = await client.GetAsync($"/api/videos/{iaStory:D}");
        Assert.Equal(HttpStatusCode.OK, asset.StatusCode);
        Assert.Equal("video/mp4", asset.Content.Headers.ContentType?.MediaType);
        Assert.Equal(videoBytes, await asset.Content.ReadAsByteArrayAsync());

        using var otherClient = api.CreateClient();
        Assert.Equal(HttpStatusCode.OK, (await otherClient.PostAsJsonAsync("/api/auth/register", new
        {
            email = $"feed-other-{Guid.NewGuid():N}@example.invalid",
            password = "SenhaDeTeste123!",
            displayName = "Outro Feed"
        })).StatusCode);
        using var otherFeed = JsonDocument.Parse(await (await otherClient.GetAsync("/api/me/feed")).Content.ReadAsStringAsync());
        Assert.Equal("general", otherFeed.RootElement.GetProperty("mode").GetString());
        Assert.Equal(2, otherFeed.RootElement.GetProperty("total").GetInt32());
        Assert.Contains(otherFeed.RootElement.GetProperty("items").EnumerateArray(), item => item.GetProperty("id").GetString() == generalStory.ToString());
    }

    [IntegrationFact]
    public async Task BootstrappedAdminReceivesPlusPlanAndCanRunMoreThanThreeComparisons()
    {
        await ResetAsync();
        var stories = new List<Guid>();
        for (var i = 1; i <= 4; i++) stories.Add(await SeedCorroboratedStoryAsync($"admin-{i}"));

        var email = $"admin-{Guid.NewGuid():N}@example.invalid";
        const string password = "SenhaAdminTeste123!";
        var member = new Member { Email = email, DisplayName = "Admin Demo", PlanId = "free", IsAdmin = false };
        member.PasswordHash = new PasswordHasher<Member>().HashPassword(member, password);
        await pg.ExecAsync("""
            INSERT INTO "Members" ("Id", "Email", "DisplayName", "PasswordHash", "PlanId", "IsAdmin")
            VALUES ($1, $2, $3, $4, $5, $6)
            """, member.Id, member.Email, member.DisplayName, member.PasswordHash, member.PlanId, member.IsAdmin);

        await using var api = await ApiServer.StartAsync(ApiConnectionString(), bootstrapAdminEmail: email);
        using var client = api.CreateClient();

        var login = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);

        using var me = JsonDocument.Parse(await (await client.GetAsync("/api/auth/me")).Content.ReadAsStringAsync());
        Assert.True(me.RootElement.GetProperty("isAdmin").GetBoolean());

        using var usage = JsonDocument.Parse(await (await client.GetAsync("/api/me/usage")).Content.ReadAsStringAsync());
        Assert.Equal("plus", usage.RootElement.GetProperty("planId").GetString());
        Assert.Equal(60, usage.RootElement.GetProperty("quota").GetInt32());
        Assert.Equal("plus", await pg.ScalarAsync<string>("""SELECT "PlanId" FROM "Members" WHERE "Id" = $1""", member.Id));

        foreach (var storyId in stories)
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, "/api/comparisons")
            {
                Content = JsonContent.Create(new { storyId })
            };
            req.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString());
            var response = await client.SendAsync(req);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }
    }
}
