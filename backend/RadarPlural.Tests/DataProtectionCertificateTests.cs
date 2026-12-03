using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Xml.Linq;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.AspNetCore.DataProtection.Repositories;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using RadarPlural.Api;

namespace RadarPlural.Tests;

public class DataProtectionCertificateTests
{
    private static X509Certificate2 Certificate(DateTimeOffset? from = null, DateTimeOffset? to = null)
    {
        using var rsa = RSA.Create(2048);
        var request = new CertificateRequest("CN=ephemeral-unit-test", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        return request.CreateSelfSigned(from ?? DateTimeOffset.UtcNow.AddDays(-1), to ?? DateTimeOffset.UtcNow.AddDays(30));
    }
    private static IConfiguration Config(X509Certificate2? current = null, X509Certificate2? previous = null)
    {
        var values = new Dictionary<string, string?>();
        if (current is not null) values["DataProtection:CertificateBase64"] = Convert.ToBase64String(current.Export(X509ContentType.Pfx));
        if (previous is not null) values["DataProtection:PreviousCertificateBase64"] = Convert.ToBase64String(previous.Export(X509ContentType.Pfx));
        return new ConfigurationBuilder().AddInMemoryCollection(values).Build();
    }
    private sealed class MemoryKeys : IXmlRepository
    {
        private readonly List<XElement> values = [];
        public IReadOnlyCollection<XElement> GetAllElements() => values.Select(x => new XElement(x)).ToArray();
        public void StoreElement(XElement element, string friendlyName) => values.Add(new XElement(element));
    }
    private static ServiceProvider Services(DataProtectionCertificates certificates, MemoryKeys keys)
    {
        var services = new ServiceCollection();
        var builder = services.AddDataProtection().SetApplicationName("certificate-tests").AddKeyManagementOptions(o => o.XmlRepository = keys);
        certificates.Configure(builder);
        return services.BuildServiceProvider();
    }
    [Fact]
    public void NoConfigurationIsExplicitlyDisabledWithoutChangingDefaults()
    {
        using var certificates = DataProtectionCertificates.Load(Config());
        Assert.False(certificates.Enabled);
    }
    [Theory]
    [InlineData("sensitive-invalid-value")]
    [InlineData("AAAA")]
    public void InvalidCertificateFailsWithGenericMessageWithoutSecretOrInnerException(string value)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?> { ["DataProtection:CertificateBase64"] = value }).Build();
        var ex = Assert.Throws<InvalidOperationException>(() => DataProtectionCertificates.Load(config));
        Assert.Equal(DataProtectionCertificates.InvalidConfigurationMessage, ex.Message);
        Assert.Null(ex.InnerException);
        Assert.DoesNotContain(value, ex.ToString());
    }
    [Fact]
    public void MissingPrivateKeyExpiredAndFutureCertificatesAreRejected()
    {
        using var original = Certificate();
        using var publicOnly = X509CertificateLoader.LoadCertificate(original.Export(X509ContentType.Cert));
        using var expired = Certificate(DateTimeOffset.UtcNow.AddDays(-10), DateTimeOffset.UtcNow.AddDays(-1));
        using var future = Certificate(DateTimeOffset.UtcNow.AddDays(1), DateTimeOffset.UtcNow.AddDays(10));
        foreach (var cert in new[] {publicOnly, expired, future})
            Assert.Throws<InvalidOperationException>(() => DataProtectionCertificates.Load(Config(cert)));
    }
    [Fact]
    public void IncorrectPasswordAndUnsupportedKeyAreRejectedWithoutLoaderDetails()
    {
        using var certificate = Certificate();
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?> {
            ["DataProtection:CertificateBase64"] = Convert.ToBase64String(certificate.Export(X509ContentType.Pfx, "memory-only-test-password")),
            ["DataProtection:CertificatePassword"] = "wrong-memory-only-password"
        }).Build();
        var ex = Assert.Throws<InvalidOperationException>(() => DataProtectionCertificates.Load(config));
        Assert.Equal(DataProtectionCertificates.InvalidConfigurationMessage, ex.Message);
        Assert.Null(ex.InnerException);
        using var ecdsa = ECDsa.Create();
        using var unsupported = new CertificateRequest("CN=ephemeral-unsupported", ecdsa, HashAlgorithmName.SHA256)
            .CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddDays(1));
        Assert.Throws<InvalidOperationException>(() => DataProtectionCertificates.Load(Config(unsupported)));
    }
    [Fact]
    public void PartialConfigurationCannotSilentlyFallBackToPlaintext()
    {
        using var previous = Certificate();
        Assert.Throws<InvalidOperationException>(() => DataProtectionCertificates.Load(Config(previous: previous)));
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?> { ["DataProtection:CertificatePassword"] = "not-logged" }).Build();
        Assert.Throws<InvalidOperationException>(() => DataProtectionCertificates.Load(config));
    }
    [Fact]
    public void KeysAreEncryptedInMemoryAndCanBeReadAfterProviderRestartAndCertificateRotation()
    {
        using var old = Certificate(); using var current = Certificate();
        var keys = new MemoryKeys(); string payload;
        using (var certificates = DataProtectionCertificates.Load(Config(old)))
        using (var services = Services(certificates, keys))
        {
            payload = services.GetRequiredService<IDataProtectionProvider>().CreateProtector("cookie").Protect("fictitious-session");
        }
        var stored = keys.GetAllElements().Single(x => x.Name.LocalName == "key");
        Assert.Contains(stored.Descendants(), x => x.Name.LocalName == "encryptedSecret");
        Assert.DoesNotContain(stored.Descendants(), x => x.Name.LocalName == "masterKey");
        using (var missingPrevious = DataProtectionCertificates.Load(Config(current)))
        using (var wrongProvider = Services(missingPrevious, keys))
            Assert.Throws<CryptographicException>(() => wrongProvider.GetRequiredService<IDataProtectionProvider>().CreateProtector("cookie").Unprotect(payload));
        using var rotated = DataProtectionCertificates.Load(Config(current, old));
        using var restarted = Services(rotated, keys);
        Assert.Equal("fictitious-session", restarted.GetRequiredService<IDataProtectionProvider>().CreateProtector("cookie").Unprotect(payload));
        var beforeNewKey = keys.GetAllElements().Count(x => x.Name.LocalName == "key");
        restarted.GetRequiredService<IKeyManager>().CreateNewKey(DateTimeOffset.UtcNow, DateTimeOffset.UtcNow.AddDays(90));
        Assert.Equal(beforeNewKey + 1, keys.GetAllElements().Count(x => x.Name.LocalName == "key"));
        Assert.All(keys.GetAllElements().Where(x=>x.Name.LocalName=="key"), x => Assert.Contains(x.Descendants(), e => e.Name.LocalName=="encryptedSecret"));
    }
}
