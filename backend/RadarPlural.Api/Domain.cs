using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace RadarPlural.Api;


public sealed class AppDb(DbContextOptions<AppDb> options) : DbContext(options), IDataProtectionKeyContext
{
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();
    public DbSet<Member> Members => Set<Member>();
    public DbSet<MemberInterest> MemberInterests => Set<MemberInterest>();
    public DbSet<Post> Posts => Set<Post>();
    public DbSet<SavedPost> Saved => Set<SavedPost>();
    public DbSet<ContentLike> ContentLikes => Set<ContentLike>();
    public DbSet<Report> Reports => Set<Report>();
    public DbSet<FeedItem> FeedItems => Set<FeedItem>();
    public DbSet<Story> Stories => Set<Story>();
    public DbSet<StoryVideoAsset> StoryVideoAssets => Set<StoryVideoAsset>();
    public DbSet<UsageMonth> UsageMonths => Set<UsageMonth>();
    public DbSet<StoryAudit> StoryAudits => Set<StoryAudit>();
    public DbSet<UsageReservation> UsageReservations => Set<UsageReservation>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Member>().HasIndex(x => x.Email).IsUnique();
        b.Entity<Post>(e =>
        {
            e.Property(x => x.ModerationStatus).HasMaxLength(16).HasDefaultValue(PublicationStatus.Pending);
            e.Property(x => x.ModerationReason).HasMaxLength(1000);
            e.HasIndex(x => new { x.ModerationStatus, x.CreatedAt });
            e.ToTable(t =>
            {
                t.HasCheckConstraint("CK_Posts_ModerationStatus", "\"ModerationStatus\" IN ('pending', 'approved', 'rejected')");
                t.HasCheckConstraint("CK_Posts_RejectionReason", "\"ModerationStatus\" <> 'rejected' OR (\"ModerationReason\" IS NOT NULL AND length(trim(\"ModerationReason\")) BETWEEN 5 AND 1000)");
            });
        });
        b.Entity<MemberInterest>(e =>
        {
            e.HasKey(x => new { x.MemberId, x.Topic });
            e.Property(x => x.Topic).HasMaxLength(60);
            e.HasOne<Member>().WithMany().HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<StoryVideoAsset>(e =>
        {
            e.HasKey(x => x.StoryId);
            e.Property(x => x.Status).HasMaxLength(16);
            e.Property(x => x.AssetUrl).HasMaxLength(2048);
            e.Property(x => x.Transcript).HasMaxLength(4000);
            e.Property(x => x.ContentType).HasMaxLength(100);
            e.HasOne<Story>().WithMany().HasForeignKey(x => x.StoryId).OnDelete(DeleteBehavior.Cascade);
            e.ToTable(t =>
            {
                t.HasCheckConstraint("CK_StoryVideoAssets_Status", "\"Status\" IN ('queued', 'processing', 'ready', 'failed')");
                t.HasCheckConstraint("CK_StoryVideoAssets_ReadyUrl", "\"Status\" <> 'ready' OR \"AssetUrl\" IS NOT NULL");
                t.HasCheckConstraint("CK_StoryVideoAssets_ReadyContent", "\"Status\" <> 'ready' OR \"Content\" IS NOT NULL");
                t.HasCheckConstraint("CK_StoryVideoAssets_ContentSize", "\"Content\" IS NULL OR octet_length(\"Content\") <= 3145728");
                t.HasCheckConstraint("CK_StoryVideoAssets_Duration", "\"DurationSeconds\" IS NULL OR \"DurationSeconds\" > 0");
            });
        });
        // Curtidas (Likes.cs): uma por membro e alvo; o índice por (tipo, alvo) acelera a contagem em lote.
        b.Entity<ContentLike>(e =>
        {
            e.HasKey(x => new { x.MemberId, x.Kind, x.TargetId });
            e.Property(x => x.Kind).HasMaxLength(10);
            e.HasIndex(x => new { x.Kind, x.TargetId });
            e.HasOne<Member>().WithMany().HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.Cascade);
            e.ToTable(t => t.HasCheckConstraint("CK_ContentLikes_Kind", "\"Kind\" IN ('story', 'news', 'post')"));
        });
        b.Entity<SavedPost>().HasKey(x => new { x.MemberId, x.PostId });
        b.Entity<SavedPost>().HasOne<Post>().WithMany().HasForeignKey(x => x.PostId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Report>().HasOne<Post>().WithMany().HasForeignKey(x => x.PostId).OnDelete(DeleteBehavior.Cascade);

        // Itens coletados pelo RadarPlural.Worker. A URL canônica é a chave de deduplicação (ON CONFLICT DO NOTHING).
        b.Entity<FeedItem>(e =>
        {
            e.HasIndex(x => x.Url).IsUnique();
            e.HasIndex(x => x.SourceId);
            e.Property(x => x.SourceId).HasMaxLength(64);
            e.Property(x => x.SourceName).HasMaxLength(120);
            e.Property(x => x.Topic).HasMaxLength(60);
            e.Property(x => x.Url).HasMaxLength(2048);
            e.Property(x => x.Title).HasMaxLength(300);
            e.Property(x => x.Summary).HasMaxLength(1000);
            // Triagem (decisoes/0003): "triado" segue no pipeline; "descartado" guarda o motivo e sai do feed.
            e.Property(x => x.Status).HasMaxLength(20).HasDefaultValue("triado");
            e.Property(x => x.DiscardReason).HasMaxLength(40);
            e.Property(x => x.Flags).HasMaxLength(200).HasDefaultValue("");
            e.HasIndex(x => new { x.Status, x.CollectedAt });
            e.HasOne<Story>().WithMany().HasForeignKey(x => x.StoryId).OnDelete(DeleteBehavior.SetNull);
        });
        // História = notícias de veículos diferentes sobre o mesmo acontecimento. Estatísticas recalculadas pelo Worker.
        b.Entity<Story>(e =>
        {
            e.Property(x => x.Title).HasMaxLength(300);
            e.Property(x => x.Topic).HasMaxLength(60);
            e.Property(x => x.Status).HasMaxLength(20).HasDefaultValue("agrupada");
            e.HasIndex(x => x.LastPublishedAt);
            // Fila do pipeline (decisoes/0004): várias réplicas de worker reservam histórias com FOR UPDATE SKIP LOCKED.
            e.Property(x => x.LeaseOwner).HasMaxLength(100);
            e.Property(x => x.LastError).HasMaxLength(500);
            e.HasIndex(x => new { x.Status, x.LeaseUntil });
        });
        // RN03: uso mensal por membro e reservas idempotentes (adaptador PgUsageLedger faz a reserva atômica em SQL).
        b.Entity<UsageMonth>(e =>
        {
            e.HasKey(x => new { x.MemberId, x.Month });
            e.Property(x => x.Month).HasMaxLength(7);
            e.HasOne<Member>().WithMany().HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.Cascade);
            e.ToTable(t => t.HasCheckConstraint("CK_UsageMonths_Used", "\"Used\" >= 0"));
        });
        b.Entity<UsageReservation>(e =>
        {
            e.HasKey(x => x.Key);
            e.Property(x => x.Month).HasMaxLength(7);
            e.Property(x => x.Status).HasMaxLength(10);
            e.HasIndex(x => new { x.MemberId, x.Month });
            e.HasOne<Member>().WithMany().HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<Member>().Property(x => x.PlanId).HasMaxLength(20).HasDefaultValue("free");
        // Comparações (contrato v1) guardadas em jsonb, com a versão da história que foi comparada.
        b.Entity<StoryAudit>(e =>
        {
            e.Property(x => x.Provider).HasMaxLength(40);
            e.Property(x => x.Result).HasColumnType("jsonb");
            e.HasIndex(x => new { x.StoryId, x.CreatedAt });
            e.HasOne<Story>().WithMany().HasForeignKey(x => x.StoryId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
public class Member
{
    public Guid Id
    {
        get;
        set;
    } = Guid.NewGuid();
    public string Email
    {
        get;
        set;
    } = "";
    public string DisplayName
    {
        get;
        set;
    } = "";
    public string PasswordHash
    {
        get;
        set;
    } = "";
    // Plano de assinatura (RadarPlural.Domain.Billing.PlanCatalog). Sem pagamento real no TCC: o admin altera.
    public string PlanId { get; set; } = "free";
    // Data de cadastro para o painel administrativo. Contas anteriores à migração MembroCriadoEm ficam sem data (null).
    public DateTimeOffset? CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public bool IsAdmin
    {
        get;
        set;
    }
}

public sealed class MemberInterest
{
    public Guid MemberId { get; set; }
    public string Topic { get; set; } = "";
}

public sealed class StoryVideoAsset
{
    public Guid StoryId { get; set; }
    public string Status { get; set; } = "queued";
    public string? AssetUrl { get; set; }
    public string? ContentType { get; set; }
    public byte[]? Content { get; set; }
    public int? DurationSeconds { get; set; }
    public string? Transcript { get; set; }
    public DateTimeOffset? GeneratedAt { get; set; }
}

public sealed record StoryVideoSummary(Guid StoryId, string Status, string? AssetUrl, string? ContentType, int? DurationSeconds, string? Transcript, DateTimeOffset? GeneratedAt);

public class Post
{
    public string ModerationStatus { get; set; } = PublicationStatus.Pending;
    public string? ModerationReason { get; set; }
    public Guid? ReviewedBy { get; set; }
    public DateTimeOffset? ReviewedAt { get; set; }
    public Guid Id
    {
        get;
        set;
    } = Guid.NewGuid();
    public string Url
    {
        get;
        set;
    } = "";
    public string Title
    {
        get;
        set;
    } = "";
    public string Topic
    {
        get;
        set;
    } = "";
    public string Type
    {
        get;
        set;
    } = "";
    public string Comment
    {
        get;
        set;
    } = "";
    public Guid AuthorId
    {
        get;
        set;
    }
    public string AuthorName
    {
        get;
        set;
    } = "";
    public DateTimeOffset CreatedAt
    {
        get;
        set;
    } = DateTimeOffset.UtcNow;
    public bool Hidden
    {
        get;
        set;
    }
}
public class SavedPost
{
    public Guid MemberId
    {
        get;
        set;
    }
    public Guid PostId
    {
        get;
        set;
    }
}
public class Report
{
    public Guid Id
    {
        get;
        set;
    } = Guid.NewGuid();
    public Guid MemberId
    {
        get;
        set;
    }
    public Guid PostId
    {
        get;
        set;
    }
    public string Reason
    {
        get;
        set;
    } = "";
    public DateTimeOffset CreatedAt
    {
        get;
        set;
    } = DateTimeOffset.UtcNow;
}
// Notícia coletada de fonte aprovada. Guarda só título, resumo curto e link: o texto completo fica no site de origem.
public class FeedItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string SourceId { get; set; } = "";
    public string SourceName { get; set; } = "";
    public string Topic { get; set; } = "";
    public string Url { get; set; } = "";
    public string Title { get; set; } = "";
    public string Summary { get; set; } = "";
    public DateTimeOffset? PublishedAt { get; set; }
    public DateTimeOffset CollectedAt { get; set; } = DateTimeOffset.UtcNow;
    public string Status { get; set; } = "triado";
    public string? DiscardReason { get; set; }
    public string Flags { get; set; } = "";
    public Guid? StoryId { get; set; }
}
public class StoryAudit
{
    public Guid Id { get; set; }
    public Guid StoryId { get; set; }
    public int StoryVersion { get; set; }
    public string Provider { get; set; } = "";
    public bool Simulated { get; set; }
    public string Result { get; set; } = "{}";
    public DateTimeOffset CreatedAt { get; set; }
}
public class UsageMonth
{
    public Guid MemberId { get; set; }
    public string Month { get; set; } = "";
    public int Used { get; set; }
}
public class UsageReservation
{
    public Guid Key { get; set; }
    public Guid MemberId { get; set; }
    public string Month { get; set; } = "";
    public string Status { get; set; } = "reserved"; // reserved | settled | released
    public DateTimeOffset CreatedAt { get; set; }
}
public class Story
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Title { get; set; } = "";
    public string Topic { get; set; } = "";
    public string Status { get; set; } = "agrupada";
    public int ItemCount { get; set; }
    public int SourceCount { get; set; }
    public DateTimeOffset FirstPublishedAt { get; set; }
    public DateTimeOffset LastPublishedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public int Attempts { get; set; }
    public string? LeaseOwner { get; set; }
    public DateTimeOffset? LeaseUntil { get; set; }
    public string? LastError { get; set; }
    // Sobe quando o agrupamento muda as notícias da história: trabalho feito sobre versão antiga não avança o estado.
    public int Version { get; set; }
}
public record RegisterInput(string Email, string Password, string DisplayName);

public record LoginInput(string Email, string Password);

public record PostInput(string Url, string Title, string Topic, string Type, string? Comment);

public record InterestInput(string?[]? Topics);

public record ReportInput(string Reason);

public static class Rules
{
    public static bool ValidUrl(string? value) => Uri.TryCreate(value, UriKind.Absolute, out var uri) && (uri.Scheme == "https" || uri.Scheme == "http") && !string.IsNullOrWhiteSpace(uri.Host) && string.IsNullOrEmpty(uri.UserInfo);

}
// Atomic reservation prevents parallel requests overspending. Persist in a transactional ledger before production AI calls.
public sealed class UsageBudget
{
    private readonly int quota;
    private readonly decimal budget;
    public UsageBudget(int quota, decimal budget)
    {
        if (quota < 0 || budget < 0) throw new ArgumentOutOfRangeException(nameof(quota));
        this.quota = quota;
        this.budget = budget;
    }
    private readonly object gate = new();
    private readonly HashSet<Guid> requests = [];
    private int used;
    private decimal spent;

    public bool TryReserve(Guid requestId, decimal estimatedCost)
    {
        lock (gate)
        {
            if (estimatedCost < 0) throw new ArgumentOutOfRangeException(nameof(estimatedCost));
            if (requests.Contains(requestId)) return true;
            if (used >= quota || spent + estimatedCost > budget) return false;
            requests.Add(requestId);
            used++;
            spent += estimatedCost;
            return true;
        }
    }
    public (int Used, decimal Spent) Snapshot()
    {
        lock (gate) return (used, spent);
    }
}
public static class Auth
{
    public static Guid Id(Microsoft.AspNetCore.Http.HttpContext ctx) => Guid.Parse(ctx.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value);
}

public static class FinancialRules
{
    public static decimal AiBudget(decimal price, decimal otherVariableCosts, decimal contributionRate)
    {
        if (price < 0 || otherVariableCosts < 0 || contributionRate < 0 || contributionRate > 1) throw new ArgumentOutOfRangeException(nameof(price));
        var available = price * (1 - contributionRate) - otherVariableCosts;
        if (available < 0) throw new ArgumentException("Plano não cobre custos e margem.");
        return decimal.Floor(available * 100) / 100;
    }
    public static (decimal Contribution, decimal Result) Period(decimal revenue, decimal otherVariableCosts, decimal aiCosts, decimal fixedCosts)
    {
        if (revenue < 0 || otherVariableCosts < 0 || aiCosts < 0 || fixedCosts < 0) throw new ArgumentOutOfRangeException(nameof(revenue));
        var contribution = revenue - otherVariableCosts - aiCosts;
        return (contribution, contribution - fixedCosts);
    }
}
