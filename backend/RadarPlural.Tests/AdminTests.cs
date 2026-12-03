using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Npgsql;
using RadarPlural.Api;

namespace RadarPlural.Tests;

public class AdminBootstrapTests
{
    [Fact]
    public void ParsesSeveralEmailsSeparatedByCommaSemicolonOrSpaceNormalizedAndWithoutDuplicates()
    {
        var emails = AdminBootstrap.ParseEmails(" Ana@Example.invalid, bia@example.invalid;ana@example.invalid\n carla@example.invalid ,, ");
        Assert.Equal(["ana@example.invalid", "bia@example.invalid", "carla@example.invalid"], emails);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ,; ")]
    public void EmptyConfigurationPromotesNobody(string? value) => Assert.Empty(AdminBootstrap.ParseEmails(value));
}

[Collection("postgres")]
public class AdminIntegrationTests(PostgresFixture pg)
{
    private const string Password = "SenhaAdminTeste123!";

    [IntegrationFact]
    public async Task LoginUpgradesLegacyHashOnlyForTheCorrectPassword()
    {
        await ResetAsync();
        var member = await SeedMemberAsync("legacy");
        var oldHash = member.PasswordHash;
        await using var api = await ApiServer.StartAsync(ApiConnectionString());
        using var client = api.CreateClient();
        var failed = await client.PostAsJsonAsync("/api/auth/login", new { email = member.Email, password = "WrongPassword123!" });
        Assert.Equal(HttpStatusCode.Unauthorized, failed.StatusCode);
        Assert.Equal(oldHash, await pg.ScalarAsync<string>("""SELECT "PasswordHash" FROM "Members" WHERE "Id" = $1""", member.Id));
        var login = await client.PostAsJsonAsync("/api/auth/login", new { email = member.Email, password = Password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var upgraded = await pg.ScalarAsync<string>("""SELECT "PasswordHash" FROM "Members" WHERE "Id" = $1""", member.Id);
        Assert.NotEqual(oldHash, upgraded);
        var options = new PasswordHasherOptions { IterationCount = 210_000 };
        var hasher = new PasswordHasher<Member>(Microsoft.Extensions.Options.Options.Create(options));
        Assert.Equal(PasswordVerificationResult.Success, hasher.VerifyHashedPassword(member, upgraded, Password));
        Assert.DoesNotContain("PasswordHash", await login.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/auth/me")).StatusCode);
    }

    private async Task ResetAsync() => await pg.ExecAsync("""
        DELETE FROM "StoryAudits";
        DELETE FROM "UsageReservations";
        DELETE FROM "UsageMonths";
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

    private async Task<Member> SeedMemberAsync(string name, string plan = "free", bool admin = false)
    {
        var member = new Member { Email = $"{name}-{Guid.NewGuid():N}@example.invalid", DisplayName = name, PlanId = plan, IsAdmin = admin };
        member.PasswordHash = new PasswordHasher<Member>().HashPassword(member, Password);
        await pg.ExecAsync("""
            INSERT INTO "Members" ("Id", "Email", "DisplayName", "PasswordHash", "PlanId", "IsAdmin")
            VALUES ($1, $2, $3, $4, $5, $6)
            """, member.Id, member.Email, member.DisplayName, member.PasswordHash, member.PlanId, member.IsAdmin);
        return member;
    }

    private static async Task<HttpClient> LoginAsync(ApiServer api, Member member)
    {
        var client = api.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new { email = member.Email, password = Password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        return client;
    }

    private static async Task<JsonDocument> JsonAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return JsonDocument.Parse(await response.Content.ReadAsStringAsync());
    }

    [IntegrationFact]
    public async Task BootstrapListPromotesEveryExistingAccountAndGivesPlus()
    {
        await ResetAsync();
        var ana = await SeedMemberAsync("ana");
        var bia = await SeedMemberAsync("bia");
        var outsider = await SeedMemberAsync("outsider");

        // Uma conta listada ainda não existe: as demais são promovidas mesmo assim.
        var list = $"{ana.Email.ToUpperInvariant()}, nao-existe@example.invalid; {bia.Email}";
        await using var api = await ApiServer.StartAsync(ApiConnectionString(), bootstrapAdminEmail: list);

        Assert.True(await pg.ScalarAsync<bool>("""SELECT "IsAdmin" FROM "Members" WHERE "Id" = $1""", ana.Id));
        Assert.True(await pg.ScalarAsync<bool>("""SELECT "IsAdmin" FROM "Members" WHERE "Id" = $1""", bia.Id));
        Assert.Equal("plus", await pg.ScalarAsync<string>("""SELECT "PlanId" FROM "Members" WHERE "Id" = $1""", bia.Id));
        Assert.False(await pg.ScalarAsync<bool>("""SELECT "IsAdmin" FROM "Members" WHERE "Id" = $1""", outsider.Id));
    }

    [IntegrationFact]
    public async Task AdminAreaRejectsAnonymousAndCommonMembers()
    {
        await ResetAsync();
        var common = await SeedMemberAsync("comum");
        await using var api = await ApiServer.StartAsync(ApiConnectionString());

        using var anonymous = api.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/admin/members")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/admin/stats")).StatusCode);

        using var client = await LoginAsync(api, common);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/admin/members")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/admin/stats")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsJsonAsync($"/api/admin/members/{common.Id}/plan", new { planId = "plus" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsJsonAsync($"/api/admin/members/{common.Id}/admin", new { isAdmin = true })).StatusCode);
        Assert.Equal("free", await pg.ScalarAsync<string>("""SELECT "PlanId" FROM "Members" WHERE "Id" = $1""", common.Id));
    }

    [IntegrationFact]
    public async Task AdminListsFiltersAndChangesPlanOfMembers()
    {
        await ResetAsync();
        var admin = await SeedMemberAsync("admin", "plus", admin: true);
        var carla = await SeedMemberAsync("carla");
        await SeedMemberAsync("davi", "plus");
        await pg.ExecAsync("""INSERT INTO "UsageMonths" ("MemberId", "Month", "Used") VALUES ($1, $2, 2)""",
            carla.Id, RadarPlural.Domain.Billing.UsageRules.MonthKey(DateTimeOffset.UtcNow));

        await using var api = await ApiServer.StartAsync(ApiConnectionString());
        using var client = await LoginAsync(api, admin);

        using (var all = await JsonAsync(await client.GetAsync("/api/admin/members")))
            Assert.Equal(3, all.RootElement.GetProperty("total").GetInt32());

        using (var found = await JsonAsync(await client.GetAsync("/api/admin/members?search=CARLA")))
        {
            var item = Assert.Single(found.RootElement.GetProperty("items").EnumerateArray());
            Assert.Equal(carla.Id, item.GetProperty("id").GetGuid());
            Assert.Equal("free", item.GetProperty("planId").GetString());
            Assert.Equal(2, item.GetProperty("usedThisMonth").GetInt32());
            Assert.Equal(3, item.GetProperty("quota").GetInt32());
            Assert.False(item.GetProperty("isAdmin").GetBoolean());
            Assert.False(item.TryGetProperty("passwordHash", out _));
        }

        using (var plus = await JsonAsync(await client.GetAsync("/api/admin/members?plan=plus")))
            Assert.Equal(2, plus.RootElement.GetProperty("total").GetInt32());

        Assert.Equal(HttpStatusCode.NoContent, (await client.PutAsJsonAsync($"/api/admin/members/{carla.Id}/plan", new { planId = "plus" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync($"/api/admin/members/{carla.Id}/plan", new { planId = "ouro" })).StatusCode);
        Assert.Equal("plus", await pg.ScalarAsync<string>("""SELECT "PlanId" FROM "Members" WHERE "Id" = $1""", carla.Id));
    }

    [IntegrationFact]
    public async Task AdminPromotesOthersButCannotRemoveOwnAccessAndDemotionTakesEffectImmediately()
    {
        await ResetAsync();
        var admin = await SeedMemberAsync("admin", "plus", admin: true);
        var eva = await SeedMemberAsync("eva");

        await using var api = await ApiServer.StartAsync(ApiConnectionString());
        using var client = await LoginAsync(api, admin);

        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync($"/api/admin/members/{admin.Id}/admin", new { isAdmin = false })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PutAsJsonAsync($"/api/admin/members/{Guid.NewGuid()}/admin", new { isAdmin = true })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await client.PutAsJsonAsync($"/api/admin/members/{eva.Id}/admin", new { isAdmin = true })).StatusCode);

        using var evaClient = await LoginAsync(api, eva);
        Assert.Equal(HttpStatusCode.OK, (await evaClient.GetAsync("/api/admin/members")).StatusCode);

        // A sessão de Eva ainda carrega o papel admin, mas o servidor confere o banco a cada pedido administrativo.
        Assert.Equal(HttpStatusCode.NoContent, (await client.PutAsJsonAsync($"/api/admin/members/{eva.Id}/admin", new { isAdmin = false })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await evaClient.GetAsync("/api/admin/members")).StatusCode);
    }

    [IntegrationFact]
    public async Task StatsSummarizeMembersPlansUsageAndContent()
    {
        await ResetAsync();
        var admin = await SeedMemberAsync("admin", "plus", admin: true);
        var free = await SeedMemberAsync("free");
        await SeedMemberAsync("plus", "plus");
        await pg.ExecAsync("""INSERT INTO "UsageMonths" ("MemberId", "Month", "Used") VALUES ($1, $2, 3)""",
            free.Id, RadarPlural.Domain.Billing.UsageRules.MonthKey(DateTimeOffset.UtcNow));
        await pg.ExecAsync("""INSERT INTO "MemberInterests" ("MemberId", "Topic") VALUES ($1, 'ia'), ($2, 'ia'), ($1, 'ciencia')""", free.Id, admin.Id);
        var story = await pg.SeedStoryAsync(sources: 2);
        await pg.ExecAsync("""
            INSERT INTO "FeedItems" ("Id", "SourceId", "SourceName", "Topic", "Url", "Title", "Summary", "CollectedAt", "Status", "Flags", "StoryId")
            VALUES ($1, 'fonte-a', 'Fonte A', 'ia', 'https://a.example.invalid/1', 'Título A', '', now(), 'triado', '', $3),
                   ($2, 'fonte-b', 'Fonte B', 'ia', 'https://b.example.invalid/1', 'Título B', '', now(), 'descartado', '', NULL)
            """, Guid.NewGuid(), Guid.NewGuid(), story);

        await using var api = await ApiServer.StartAsync(ApiConnectionString());
        using var client = await LoginAsync(api, admin);
        using var stats = await JsonAsync(await client.GetAsync("/api/admin/stats?days=14"));
        var root = stats.RootElement;

        var members = root.GetProperty("members");
        Assert.Equal(3, members.GetProperty("total").GetInt32());
        Assert.Equal(1, members.GetProperty("admins").GetInt32());
        var byPlan = members.GetProperty("byPlan").EnumerateArray().ToDictionary(x => x.GetProperty("planId").GetString()!, x => x.GetProperty("count").GetInt32());
        Assert.Equal(1, byPlan["free"]);
        Assert.Equal(2, byPlan["plus"]);

        Assert.Equal(14, root.GetProperty("signupsByDay").GetArrayLength());
        Assert.Equal(14, root.GetProperty("collectionByDay").GetArrayLength());

        var usage = root.GetProperty("usage");
        Assert.Equal(3, usage.GetProperty("comparisonsUsed").GetInt32());
        Assert.Equal(1, usage.GetProperty("activeMembers").GetInt32());

        var revenue = root.GetProperty("revenue");
        Assert.True(revenue.GetProperty("hypothetical").GetBoolean());
        Assert.Equal(2, revenue.GetProperty("payingMembers").GetInt32());
        Assert.Equal(2 * RadarPlural.Domain.Billing.PlanCatalog.Plus.MonthlyPrice, revenue.GetProperty("monthlyRecurring").GetDecimal());

        var content = root.GetProperty("content");
        Assert.Equal(2, content.GetProperty("feedItemsLastDays").GetInt32());
        Assert.Equal(1, content.GetProperty("discardedLastDays").GetInt32());
        Assert.Equal(1, content.GetProperty("corroboratedStories").GetInt32());

        var interests = root.GetProperty("interests").EnumerateArray().ToDictionary(x => x.GetProperty("topic").GetString()!, x => x.GetProperty("members").GetInt32());
        Assert.Equal(2, interests["ia"]);
        Assert.Equal(1, interests["ciencia"]);
    }
}
