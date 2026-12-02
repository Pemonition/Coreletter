using System.Collections.ObjectModel;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace RadarPlural.Ingestion;

// Versioned editorial configuration shared by API and ingestion. No arbitrary source URLs.
public static partial class TopicCatalog
{
    private sealed record Topic(string? Id, string? Label);

    [GeneratedRegex("^[a-z0-9][a-z0-9-]{0,59}$")]
    private static partial Regex IdPattern();

    public static IReadOnlyDictionary<string, string> Load()
    {
        using var stream = typeof(TopicCatalog).Assembly.GetManifestResourceStream("coreletter.topics.json")
            ?? throw new IngestionException("Catálogo de temas ausente.");
        using var reader = new StreamReader(stream);
        return Parse(reader.ReadToEnd());
    }

    public static IReadOnlyDictionary<string, string> Parse(string json)
    {
        List<Topic>? rows;
        try { rows = JsonSerializer.Deserialize<List<Topic>>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true }); }
        catch (JsonException) { throw new IngestionException("Catálogo de temas inválido."); }
        if (rows is null || rows.Count is < 1 or > 64) throw new IngestionException("Catálogo deve conter de 1 a 64 temas.");
        var topics = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var row in rows)
        {
            if (row is null || row.Id is null || !IdPattern().IsMatch(row.Id)
                || string.IsNullOrWhiteSpace(row.Label) || row.Label.Trim().Length > 80
                || row.Label.Any(char.IsControl) || row.Label.Contains('<') || row.Label.Contains('>'))
                throw new IngestionException("Tema precisa de id estável e rótulo válido (até 80 caracteres).");
            if (!topics.TryAdd(row.Id, row.Label.Trim())) throw new IngestionException("Tema repetido no catálogo.");
        }
        return new ReadOnlyDictionary<string, string>(topics);
    }
}
