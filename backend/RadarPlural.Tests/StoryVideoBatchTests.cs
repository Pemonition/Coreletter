using RadarPlural.Pipeline;

namespace RadarPlural.Tests;

public sealed class StoryVideoBatchTests
{
    [Fact]
    public void BuildNarrationUsesOnlyShortAttributedFeedSummaries()
    {
        var narration = NewsVideoNarration.Build([
            ("Portal A", "  Um resumo\ncom contexto.  ", "Manchete A"),
            ("Portal B", null, "Manchete de fallback"),
            ("Portal C", "Resumo C", "Manchete C"),
            ("Portal D", "Não deve entrar", "Manchete D"),
        ]);

        Assert.Equal("Resumo editorial de notícias. Portal A informa: Um resumo com contexto. Portal B informa: Manchete de fallback. Portal C informa: Resumo C. Confira as fontes completas no Coreletter.", narration);
        Assert.DoesNotContain("Portal D", narration);
    }

    [Fact]
    public void BuildNarrationCapsEachPassageAt150Characters()
    {
        var longSummary = new string('a', 200);
        var narration = NewsVideoNarration.Build([
            ("Portal A", longSummary, "Manchete A"),
            ("Portal B", "Resumo B", "Manchete B"),
        ]);

        Assert.Contains(new string('a', 149) + "….", narration);
        Assert.DoesNotContain(new string('a', 150), narration);
    }
}
