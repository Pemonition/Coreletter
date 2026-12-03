using Npgsql;
using RadarPlural.Api;

namespace RadarPlural.Tests;

// Provedores gerenciados (Render, Neon) entregam a conexão como URL postgresql://;
// o Npgsql só aceita o formato chave=valor.
public class DatabaseUrlTests
{
    [Theory]
    [InlineData("verify-full", SslMode.VerifyFull)]
    [InlineData("verify-ca", SslMode.VerifyCA)]
    [InlineData("VerifyFull", SslMode.VerifyFull)]
    [InlineData("VERIFY-CA", SslMode.VerifyCA)]
    public void RecognizesStandardLibpqVerificationModes(string mode, SslMode expected)
    {
        var result = new NpgsqlConnectionStringBuilder(DatabaseUrl.ToNpgsql($"postgresql://fixture:fictional@db.example.invalid/test?sslmode={mode}"));
        Assert.Equal(expected, result.SslMode);
    }

    [Theory]
    [InlineData("ep-fictional.neon.tech", "require")]
    [InlineData("EP-FICTIONAL.NEON.TECH.", "disable")]
    [InlineData("ep-fictional-pooler.neon.tech", "prefer")]
    public void NeonUriAlwaysVerifiesCertificateAndHostname(string host, string mode)
    {
        var result = new NpgsqlConnectionStringBuilder(DatabaseUrl.ToNpgsql($"postgresql://fixture:fictional@{host}/test?sslmode={mode}"));
        Assert.Equal(SslMode.VerifyFull, result.SslMode);
    }

    [Theory]
    [InlineData("Host=ep-fictional.neon.tech;Database=test;Username=fixture;Password=fictional;SSL Mode=Require")]
    [InlineData("Host=EP-FICTIONAL.NEON.TECH.;Database=test;Username=fixture;Password=fictional;SSL Mode=Disable")]
    [InlineData("Host=ep-fictional.neon.tech;Database=test;Username=fixture;Password=fictional")]
    [InlineData("Host=localhost,ep-fictional.neon.tech:6543;Database=test;Username=fixture;Password=fictional;SSL Mode=Disable")]
    public void NeonRawConnectionCannotDowngradeTls(string input)
    {
        var result = new NpgsqlConnectionStringBuilder(DatabaseUrl.ToNpgsql(input));
        Assert.Equal(SslMode.VerifyFull, result.SslMode);
        Assert.Equal("fictional", result.Password);
        Assert.Equal("test", result.Database);
    }

    [Theory]
    [InlineData("ep.neon.tech.attacker.invalid")]
    [InlineData("ep-neon.tech")]
    [InlineData("neon.tech")]
    [InlineData("localhost")]
    [InlineData("postgres")]
    [InlineData("db.internal")]
    public void OtherHostsAreNotMistakenForManagedNeon(string host)
    {
        var raw = $"Host={host}; Port=5433; Database=test; Username=fixture; Password=fictional; SSL Mode=Disable";
        Assert.Equal(raw, DatabaseUrl.ToNpgsql(raw));
        var uri = new NpgsqlConnectionStringBuilder(DatabaseUrl.ToNpgsql($"postgresql://fixture:fictional@{host}/test?sslmode=disable"));
        Assert.Equal(SslMode.Disable, uri.SslMode);
    }

    [Theory]
    [InlineData("sslmode=verfy-full")]
    [InlineData("sslmode=99")]
    [InlineData("sslmode=")]
    [InlineData("sslmode")]
    [InlineData("sslmode=require&sslmode=disable")]
    public void InvalidOrAmbiguousUriModeFailsWithoutLeakingConfiguration(string query)
    {
        var error = Assert.Throws<InvalidOperationException>(() => DatabaseUrl.ToNpgsql($"postgresql://fixture:fictional-sensitive-value@db.example.invalid/test?{query}"));
        Assert.Equal("Invalid PostgreSQL connection configuration.", error.Message);
        Assert.Null(error.InnerException);
        Assert.DoesNotContain("fictional-sensitive-value", error.ToString());
    }

    [Fact]
    public void UrlDoProvedorViraConnectionStringDoNpgsql()
    {
        var result = new NpgsqlConnectionStringBuilder(DatabaseUrl.ToNpgsql("postgresql://app_user:s3gr%40do@db.internal:6543/coreletter"));

        Assert.Equal("db.internal", result.Host);
        Assert.Equal(6543, result.Port);
        Assert.Equal("coreletter", result.Database);
        Assert.Equal("app_user", result.Username);
        Assert.Equal("s3gr@do", result.Password);
    }

    [Fact]
    public void UrlSemPortaUsaPadraoESslModeDaQueryEhRespeitado()
    {
        var result = new NpgsqlConnectionStringBuilder(DatabaseUrl.ToNpgsql("postgres://u:p@host.example/db?sslmode=require"));

        Assert.Equal(5432, result.Port);
        Assert.Equal(SslMode.Require, result.SslMode);
    }

    [Fact]
    public void ConnectionStringNoFormatoChaveValorNaoMuda()
    {
        const string local = "Host=localhost;Port=5433;Database=radarplural;Username=radarplural;Password=fixture";

        Assert.Equal(local, DatabaseUrl.ToNpgsql(local));
    }
}
