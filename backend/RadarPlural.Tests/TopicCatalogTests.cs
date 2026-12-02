using RadarPlural.Ingestion;

namespace RadarPlural.Tests;

public class TopicCatalogTests
{
    [Fact]
    public void VersionedCatalogPreservesExistingTopicsAndAddsSports()
    {
        var topics = TopicCatalog.Load();
        Assert.Equal("Esportes", topics["esportes"]);
        Assert.Contains("ia", topics.Keys);
        Assert.Equal(topics, SourceCatalog.Areas);
    }

    [Fact]
    public void NewCuratedCategoryDoesNotRequireCodeChanges()
    {
        var topics = TopicCatalog.Parse("""[{"id":"cultura","label":"Cultura"}]""");
        Assert.Equal("Cultura", topics["cultura"]);
    }

    [Theory]
    [InlineData("[]")]
    [InlineData("[null]")]
    [InlineData("[{\"id\":\"Esportes\",\"label\":\"Esportes\"}]")]
    [InlineData("[{\"id\":\"esportes\",\"label\":\"\"}]")]
    [InlineData("[{\"id\":\"esportes\",\"label\":\"<script>\"}]")]
    [InlineData("[{\"id\":\"ia\",\"label\":\"IA\"},{\"id\":\"ia\",\"label\":\"Outro\"}]")]
    public void InvalidOrAmbiguousCatalogIsRejected(string json) => Assert.Throws<IngestionException>(() => TopicCatalog.Parse(json));
}
