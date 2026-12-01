namespace RadarPlural.Pipeline;

public static class NewsVideoNarration
{
    public static string Build(IEnumerable<(string SourceName, string? Summary, string Title)> sources)
    {
        static string Clean(string? value) => string.Join(' ', (value ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)).Trim();
        static string Short(string value, int max) => value.Length <= max ? value : value[..(max - 1)].TrimEnd() + "…";

        var passages = sources.Take(3).Select(x =>
        {
            var body = Short(Clean(x.Summary), 150);
            if (body.Length == 0) body = Short(Clean(x.Title), 150);
            body = body.TrimEnd('.', '!', '?');
            return $"{Clean(x.SourceName)} informa: {body}.";
        }).ToArray();
        return string.Join(' ', new[] { "Resumo editorial de notícias." }.Concat(passages).Append("Confira as fontes completas no Coreletter."));
    }
}
