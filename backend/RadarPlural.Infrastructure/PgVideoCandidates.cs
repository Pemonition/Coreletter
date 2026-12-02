using Npgsql;

namespace RadarPlural.Infrastructure;

// Candidate selection is separate from rendering so coverage is testable without Docker/TTS.
public static class PgVideoCandidates
{
    public static async Task<IReadOnlyList<Guid>> SelectAsync(NpgsqlDataSource db, int batchSize, CancellationToken ct = default)
    {
        if (batchSize is < 1 or > 100) throw new ArgumentOutOfRangeException(nameof(batchSize));
        var candidates = new List<Guid>();
        await using (var query = db.CreateCommand("""
            WITH demand AS (
                SELECT "Topic", count(DISTINCT "MemberId") AS followers
                FROM "MemberInterests" GROUP BY "Topic"
            ), coverage AS (
                SELECT s."Topic", max(v."GeneratedAt") AS last_video
                FROM "Stories" s JOIN "StoryVideoAssets" v ON v."StoryId" = s."Id"
                WHERE v."Status" = 'ready' GROUP BY s."Topic"
            ), eligible AS (
            SELECT s."Id", s."LastPublishedAt", coalesce(d.followers, 0) AS followers, c.last_video,
                   row_number() OVER (PARTITION BY s."Topic" ORDER BY s."LastPublishedAt" DESC, s."Id") AS topic_rank
            FROM "Stories" s
            LEFT JOIN demand d ON d."Topic" = s."Topic"
            LEFT JOIN coverage c ON c."Topic" = s."Topic"
            WHERE s."SourceCount" >= 2
              AND s."LastPublishedAt" >= now() - interval '72 hours'
              AND NOT EXISTS (
                SELECT 1 FROM "StoryVideoAssets" v
                WHERE v."StoryId" = s."Id"
                  AND (v."Status" = 'ready'
                    OR (v."Status" IN ('queued', 'processing') AND v."GeneratedAt" >= now() - interval '1 hour')
                    OR (v."Status" = 'failed' AND v."GeneratedAt" >= now() - interval '6 hours'))
              )
            )
            SELECT "Id" FROM eligible
            ORDER BY (followers > 0) DESC,
                     CASE WHEN followers > 0 THEN topic_rank ELSE 1 END,
                     CASE WHEN followers > 0 THEN last_video END ASC NULLS FIRST,
                     followers DESC, "LastPublishedAt" DESC, "Id"
            LIMIT $1
            """))
        {
            query.Parameters.AddWithValue(batchSize);
            await using var reader = await query.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct)) candidates.Add(reader.GetGuid(0));
        }

        return candidates;
    }
}
