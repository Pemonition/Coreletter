using System.Diagnostics;
using System.Globalization;
using System.Text.Json;
using Npgsql;
using RadarPlural.Infrastructure;
using RadarPlural.Pipeline;

namespace RadarPlural.Worker;

// Renders one shared vertical video per corroborated story using attributed RSS snippets.
public sealed class StoryVideoBatch(NpgsqlDataSource db, string repositoryRoot)
{
    private const int MaxVideoBytes = 3 * 1024 * 1024;
    // The first Docker render on an ephemeral GitHub runner also builds the renderer image.
    private static readonly TimeSpan ProcessTimeout = TimeSpan.FromMinutes(20);

    public async Task<int> RunAsync(int batchSize, CancellationToken ct)
    {
        var videoRoot = Path.Combine(repositoryRoot, "video");
        if (!Directory.Exists(Path.Combine(videoRoot, "node_modules")))
        {
            Log("ERRO dependências do HyperFrames ausentes. Execute npm ci --prefix video.");
            return 4;
        }

        await using (var prune = db.CreateCommand("""
            DELETE FROM "StoryVideoAssets" v
            USING "Stories" s
            WHERE v."StoryId" = s."Id" AND s."LastPublishedAt" < now() - interval '72 hours'
            """))
            await prune.ExecuteNonQueryAsync(ct);

        var candidates = new List<Guid>();
        await using (var query = db.CreateCommand("""
            SELECT s."Id"
            FROM "Stories" s
            WHERE s."SourceCount" >= 2
              AND s."LastPublishedAt" >= now() - interval '72 hours'
              AND NOT EXISTS (
                SELECT 1 FROM "StoryVideoAssets" v
                WHERE v."StoryId" = s."Id"
                  AND (v."Status" = 'ready'
                    OR (v."Status" IN ('queued', 'processing') AND v."GeneratedAt" >= now() - interval '1 hour')
                    OR (v."Status" = 'failed' AND v."GeneratedAt" >= now() - interval '6 hours'))
              )
            ORDER BY s."LastPublishedAt" DESC, s."Id"
            LIMIT $1
            """))
        {
            query.Parameters.AddWithValue(batchSize);
            await using var reader = await query.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct)) candidates.Add(reader.GetGuid(0));
        }

        var storyReader = new PgStoryReader(db);
        var completed = 0;
        var failures = 0;
        foreach (var storyId in candidates)
        {
            ct.ThrowIfCancellationRequested();
            if (!await TryClaimAsync(storyId, ct)) continue;
            try
            {
                var story = await storyReader.ReadAsync(storyId, ct);
                if (story is null || story.Items.Select(x => x.SourceId).Distinct(StringComparer.Ordinal).Count() < 2)
                    throw new InvalidOperationException("A história não tem duas fontes distintas.");

                var compositionId = $"story-{storyId:N}";
                var temporary = Path.Combine(Path.GetTempPath(), $"coreletter-video-{storyId:N}");
                Directory.CreateDirectory(temporary);
                var inputPath = Path.Combine(temporary, "story.json");
                var narrationPath = Path.Combine(temporary, "narration.txt");
                var audioPath = Path.Combine(temporary, "narracao.wav");
                var outputPath = Path.Combine(temporary, "story.mp4");
                try
                {
                    var sources = story.Items.Take(3).Select(x => new
                    {
                        sourceId = x.SourceId,
                        sourceName = x.SourceName,
                        title = x.Title,
                        summary = x.Summary
                    }).ToArray();
                    var narration = NewsVideoNarration.Build(sources.Select(x =>
                        (x.sourceName, (string?)x.summary, x.title)));
                    var input = new
                    {
                        storyId = story.StoryId,
                        title = story.Items[0].Title,
                        narration,
                        sources
                    };
                    await File.WriteAllTextAsync(inputPath, JsonSerializer.Serialize(input), ct);
                    await File.WriteAllTextAsync(narrationPath, narration, ct);
                    var hyperframes = Path.Combine(videoRoot, "node_modules", "hyperframes", "bin", "hyperframes.mjs");
                    var ttsOutput = await RunProcessAsync("node", [hyperframes, "tts", narrationPath, "--voice", "pm_alex", "--speed", "0.95", "--output", audioPath, "--json"], videoRoot, ct);
                    var ttsLine = ttsOutput.Split('\n', StringSplitOptions.RemoveEmptyEntries).LastOrDefault(x => x.TrimStart().StartsWith('{'))
                        ?? throw new InvalidOperationException("O HyperFrames não devolveu a duração da narração.");
                    using var ttsResult = JsonDocument.Parse(ttsLine);
                    if (!ttsResult.RootElement.GetProperty("ok").GetBoolean())
                        throw new InvalidOperationException("A narração local não foi gerada.");
                    var narrationDuration = ttsResult.RootElement.GetProperty("durationSeconds").GetDouble();
                    var narrationDurationArg = narrationDuration.ToString("0.###", CultureInfo.InvariantCulture);
                    await RunProcessAsync("node", [Path.Combine(videoRoot, "gerador", "gerar.mjs"), "--de-historia", inputPath,
                        "--id", compositionId, "--audio", audioPath, "--audio-duration", narrationDurationArg], repositoryRoot, ct);

                    await RunProcessAsync("node", [
                        hyperframes,
                        "render", "--docker", "--low-memory-mode",
                        "--quality", "draft", "--fps", "24", "--output", outputPath,
                        Path.Combine(videoRoot, "composicoes", compositionId)
                    ], videoRoot, ct);

                    var content = await File.ReadAllBytesAsync(outputPath, ct);
                    if (content.Length == 0 || content.Length > MaxVideoBytes)
                        throw new InvalidOperationException($"O MP4 ficou fora do limite de {MaxVideoBytes} bytes.");
                    var videoDuration = Math.Max(10, (int)Math.Ceiling(narrationDuration));
                    await SaveReadyAsync(storyId, content, narration, videoDuration, ct);
                    completed++;
                    Log($"VIDEO pronto: história {storyId:N}, {content.Length} bytes.");
                }
                finally
                {
                    if (Directory.Exists(temporary)) Directory.Delete(temporary, recursive: true);
                    var composition = Path.Combine(videoRoot, "composicoes", compositionId);
                    var roteiro = Path.Combine(videoRoot, "roteiros", $"{compositionId}.json");
                    if (Directory.Exists(composition)) Directory.Delete(composition, recursive: true);
                    if (File.Exists(roteiro)) File.Delete(roteiro);
                }
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception error)
            {
                failures++;
                await SaveFailureAsync(storyId, ct);
                var detail = error.Message.Replace('\r', ' ').Replace('\n', ' ');
                if (detail.Length > 400) detail = detail[..400];
                Log($"VIDEO falhou: história {storyId:N}; {error.GetType().Name}: {detail}");
            }
        }

        Log($"VIDEO lote concluído: {completed}/{candidates.Count} MP4 prontos, {failures} falhas.");
        return failures == 0 ? 0 : 5;
    }

    private async Task<bool> TryClaimAsync(Guid storyId, CancellationToken ct)
    {
        await using var command = db.CreateCommand("""
            INSERT INTO "StoryVideoAssets" ("StoryId", "Status", "GeneratedAt")
            VALUES ($1, 'processing', now())
            ON CONFLICT ("StoryId") DO UPDATE
            SET "Status" = 'processing', "AssetUrl" = NULL, "ContentType" = NULL, "Content" = NULL,
                "DurationSeconds" = NULL, "Transcript" = NULL, "GeneratedAt" = now()
            WHERE ("StoryVideoAssets"."Status" = 'failed' AND "StoryVideoAssets"."GeneratedAt" < now() - interval '6 hours')
               OR ("StoryVideoAssets"."Status" IN ('queued', 'processing') AND "StoryVideoAssets"."GeneratedAt" < now() - interval '1 hour')
            RETURNING "StoryId"
            """);
        command.Parameters.AddWithValue(storyId);
        var result = await command.ExecuteScalarAsync(ct);
        return result is Guid;
    }

    private async Task SaveReadyAsync(Guid storyId, byte[] content, string transcript, int durationSeconds, CancellationToken ct)
    {
        await using var command = db.CreateCommand("""
            UPDATE "StoryVideoAssets"
            SET "Status" = 'ready', "AssetUrl" = $2, "ContentType" = 'video/mp4', "Content" = $3,
                "DurationSeconds" = $5, "Transcript" = $4, "GeneratedAt" = now()
            WHERE "StoryId" = $1 AND "Status" = 'processing'
            """);
        command.Parameters.AddWithValue(storyId);
        command.Parameters.AddWithValue($"/api/videos/{storyId:D}");
        command.Parameters.AddWithValue(content);
        command.Parameters.AddWithValue(transcript);
        command.Parameters.AddWithValue(durationSeconds);
        if (await command.ExecuteNonQueryAsync(ct) != 1)
            throw new InvalidOperationException("A reserva do vídeo expirou durante a renderização.");
    }

    private async Task SaveFailureAsync(Guid storyId, CancellationToken ct)
    {
        await using var command = db.CreateCommand("""
            UPDATE "StoryVideoAssets"
            SET "Status" = 'failed', "AssetUrl" = NULL, "ContentType" = NULL, "Content" = NULL,
                "DurationSeconds" = NULL, "Transcript" = NULL, "GeneratedAt" = now()
            WHERE "StoryId" = $1 AND "Status" = 'processing'
            """);
        command.Parameters.AddWithValue(storyId);
        await command.ExecuteNonQueryAsync(ct);
    }

    private static async Task<string> RunProcessAsync(string fileName, IEnumerable<string> args, string workingDirectory, CancellationToken ct)
    {
        var start = new ProcessStartInfo(fileName) { WorkingDirectory = workingDirectory, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false, CreateNoWindow = true };
        foreach (var arg in args) start.ArgumentList.Add(arg);
        using var process = Process.Start(start) ?? throw new InvalidOperationException($"Não foi possível iniciar {fileName}.");
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(ProcessTimeout);
        var stdout = process.StandardOutput.ReadToEndAsync(timeout.Token);
        var stderr = process.StandardError.ReadToEndAsync(timeout.Token);
        try
        {
            await process.WaitForExitAsync(timeout.Token);
        }
        catch (OperationCanceledException)
        {
            try { process.Kill(entireProcessTree: true); }
            catch (InvalidOperationException) { }
            throw;
        }
        var outText = await stdout;
        var errorText = await stderr;
        if (process.ExitCode != 0)
        {
            var detail = string.Join(" ", (outText + " " + errorText).Split('\n', StringSplitOptions.RemoveEmptyEntries).TakeLast(3)).Trim();
            throw new InvalidOperationException($"{Path.GetFileName(fileName)} saiu com código {process.ExitCode}: {detail}");
        }
        return outText;
    }

    private static void Log(string message) => Console.WriteLine($"[{DateTimeOffset.UtcNow:O}] {message}");
}
