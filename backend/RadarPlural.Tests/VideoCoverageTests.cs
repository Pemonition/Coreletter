using RadarPlural.Infrastructure;

namespace RadarPlural.Tests;

[Collection("postgres")]
public class VideoCoverageTests(PostgresFixture pg)
{
    private async Task ResetAsync() => await pg.ExecAsync("""DELETE FROM "FeedItems"; DELETE FROM "Stories"; DELETE FROM "Members";""");

    private async Task FollowAsync(string topic)
    {
        var id = Guid.NewGuid();
        await pg.ExecAsync("""
            INSERT INTO "Members" ("Id", "Email", "DisplayName", "PasswordHash", "PlanId", "IsAdmin")
            VALUES ($1, $2, 'Pessoa fictícia', '', 'free', false);
            """, id, $"{id:N}@example.invalid");
        await pg.ExecAsync("""INSERT INTO "MemberInterests" ("MemberId", "Topic") VALUES ($1, $2)""", id, topic);
    }

    private async Task<Guid> StoryAsync(string topic, int ageMinutes = 0, int sources = 2)
    {
        var id = await pg.SeedStoryAsync(sources: sources, lastPublished: DateTimeOffset.UtcNow.AddMinutes(-ageMinutes));
        await pg.ExecAsync("""UPDATE "Stories" SET "Topic" = $1 WHERE "Id" = $2""", topic, id);
        return id;
    }

    private async Task AssetAsync(Guid story, string status, int ageMinutes) => await pg.ExecAsync("""
        INSERT INTO "StoryVideoAssets" ("StoryId", "Status", "GeneratedAt", "AssetUrl", "ContentType", "Content")
        VALUES ($1, $2, $3, $4, 'video/mp4', $5)
        """, story, status, DateTimeOffset.UtcNow.AddMinutes(-ageMinutes), $"/api/videos/{story:D}", new byte[] { 1 });

    [IntegrationFact]
    public async Task FollowedSportsGetsCoverageBeforeNewerUnfollowedNews()
    {
        await ResetAsync();
        await FollowAsync("esportes");
        var sport = await StoryAsync("esportes", 60);
        await StoryAsync("tecnologia");
        Assert.Equal(sport, Assert.Single(await PgVideoCandidates.SelectAsync(pg.Db, 1)));
    }

    [IntegrationFact]
    public async Task EachFollowedTopicGetsATurnBeforeSecondStoryFromSameTopic()
    {
        await ResetAsync();
        await FollowAsync("esportes"); await FollowAsync("ia");
        var sport = await StoryAsync("esportes");
        await StoryAsync("esportes", 1);
        var ai = await StoryAsync("ia", 120);
        Assert.Equal(new[] { sport, ai }, await PgVideoCandidates.SelectAsync(pg.Db, 2));
    }

    [IntegrationFact]
    public async Task NeverCoveredFollowedTopicPrecedesTopicWithRecentVideo()
    {
        await ResetAsync();
        await FollowAsync("esportes"); await FollowAsync("ia");
        var readySport = await StoryAsync("esportes", 30);
        await AssetAsync(readySport, "ready", 1);
        await StoryAsync("esportes");
        var ai = await StoryAsync("ia", 120);
        Assert.Equal(ai, Assert.Single(await PgVideoCandidates.SelectAsync(pg.Db, 1)));
    }

    [IntegrationFact]
    public async Task SelectionPreservesEligibilityCooldownAndBatchLimit()
    {
        await ResetAsync();
        await FollowAsync("esportes");
        await StoryAsync("esportes", sources: 1);
        await StoryAsync("esportes", 73 * 60);
        var ready = await StoryAsync("esportes"); await AssetAsync(ready, "ready", 0);
        var processing = await StoryAsync("esportes"); await AssetAsync(processing, "processing", 1);
        var failed = await StoryAsync("esportes"); await AssetAsync(failed, "failed", 1);
        var retry = await StoryAsync("esportes", 20); await AssetAsync(retry, "failed", 7 * 60);
        Assert.Equal(retry, Assert.Single(await PgVideoCandidates.SelectAsync(pg.Db, 4)));
    }
}
