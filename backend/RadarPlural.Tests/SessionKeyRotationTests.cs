using System.Security.Claims;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Xml.Linq;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.AspNetCore.DataProtection.Repositories;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using RadarPlural.Api;

namespace RadarPlural.Tests;

public class SessionKeyRotationTests
{
    private sealed class MemoryKeys : IXmlRepository
    {
        public List<XElement> Values { get; } = [];
        public IReadOnlyCollection<XElement> GetAllElements() => Values.Select(x => new XElement(x)).ToArray();
        public void StoreElement(XElement element, string friendlyName) => Values.Add(new XElement(element));
    }
    private sealed class EmptyView : IXmlRepository
    {
        public IReadOnlyCollection<XElement> GetAllElements() => [];
        public void StoreElement(XElement element, string friendlyName) => throw new NotSupportedException();
    }
    private static X509Certificate2 Certificate()
    {
        using var rsa = RSA.Create(2048);
        return new CertificateRequest("CN=ephemeral-rotation-test", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1)
            .CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddDays(30));
    }
    private static DataProtectionCertificates Certificates(X509Certificate2? cert = null)
    {
        var values = new Dictionary<string,string?>();
        if (cert is not null) values["DataProtection:CertificateBase64"] = Convert.ToBase64String(cert.Export(X509ContentType.Pfx));
        return DataProtectionCertificates.Load(new ConfigurationBuilder().AddInMemoryCollection(values).Build());
    }
    private static ServiceProvider Services(MemoryKeys keys, DataProtectionCertificates certificates)
    {
        var services = new ServiceCollection();
        var builder = services.AddDataProtection().SetApplicationName("rotation-tests").AddKeyManagementOptions(o => o.XmlRepository = keys);
        certificates.Configure(builder);
        return services.BuildServiceProvider();
    }
    private static TicketDataFormat Format(ServiceProvider services) => new(services.GetRequiredService<IDataProtectionProvider>().CreateProtector("rotation-cookie"));
    private static string Cookie(ServiceProvider services) => Format(services).Protect(new AuthenticationTicket(
        new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, "fictitious-member")], "test")),
        CookieAuthenticationDefaults.AuthenticationScheme));

    [Theory]
    [InlineData(false, true)]
    [InlineData(true, false)]
    [InlineData(false, false)]
    public void MissingAcknowledgmentOrCertificateCausesNoRepositoryChanges(bool acknowledged, bool certificateEnabled)
    {
        var keys = new MemoryKeys(); using var certs = Certificates(); using var services = Services(keys, certs);
        _ = Cookie(services);
        var before = keys.GetAllElements().Select(x => x.ToString()).ToArray();
        var manager = services.GetRequiredService<IKeyManager>();
        Assert.Throws<InvalidOperationException>(() => SessionKeyRotation.Execute(manager, keys, acknowledged, certificateEnabled));
        Assert.Equal(before, keys.GetAllElements().Select(x => x.ToString()).ToArray());
        Assert.All(manager.GetAllKeys(), x => Assert.False(x.IsRevoked));
    }
    [Fact]
    public void RotationPersistsProtectedReplacementBeforeRevokingAndPreservesLegacyRows()
    {
        var keys = new MemoryKeys(); string oldCookie; Guid oldId;
        using (var plain = Certificates())
        using (var legacy = Services(keys, plain))
        {
            oldCookie = Cookie(legacy);
            oldId = legacy.GetRequiredService<IKeyManager>().GetAllKeys().Single().KeyId;
        }
        var original = keys.GetAllElements().Single(x => x.Name.LocalName == "key").ToString();
        Assert.Contains(keys.GetAllElements().Single().Descendants(), x => x.Name.LocalName == "masterKey");
        using var cert = Certificate(); using var certs = Certificates(cert); string newCookie;
        using (var services = Services(keys, certs))
        {
            Assert.NotNull(Format(services).Unprotect(oldCookie));
            var result = SessionKeyRotation.Execute(services.GetRequiredService<IKeyManager>(), keys, true, true);
            Assert.Equal(1, result.PreviousKeysRevoked);
            Assert.Equal(1, result.ProtectedKeysCreated);
            // The operator process exits; every web replica must restart before issuing replacement cookies.
        }
        Assert.Contains(keys.GetAllElements(), x => x.ToString() == original);
        Assert.Equal(2, keys.GetAllElements().Count(x => x.Name.LocalName == "key"));
        var protectedEntry = keys.GetAllElements().Single(x => x.Name.LocalName == "key" && (string?)x.Attribute("id") != oldId.ToString());
        Assert.Contains(protectedEntry.Descendants(), x => x.Name.LocalName == "encryptedSecret");
        using var restarted = Services(keys, certs);
        Assert.Null(Format(restarted).Unprotect(oldCookie));
        newCookie = Cookie(restarted);
        using var secondRestart = Services(keys, certs);
        Assert.NotNull(Format(secondRestart).Unprotect(newCookie));
        Assert.True(restarted.GetRequiredService<IKeyManager>().GetAllKeys().Single(x => x.KeyId == oldId).IsRevoked);
    }
    [Fact]
    public void FailedPersistenceVerificationDoesNotRevokeExistingKeys()
    {
        var keys = new MemoryKeys(); using var cert = Certificate(); using var certs = Certificates(cert); using var services = Services(keys, certs);
        _ = Cookie(services); var manager = services.GetRequiredService<IKeyManager>();
        var ex = Assert.Throws<InvalidOperationException>(() => SessionKeyRotation.Execute(manager, new EmptyView(), true, true));
        Assert.Equal(SessionKeyRotation.FailureMessage, ex.Message);
        Assert.Null(ex.InnerException);
        Assert.All(manager.GetAllKeys(), x => Assert.False(x.IsRevoked));
        Assert.Equal(2, keys.GetAllElements().Count(x => x.Name.LocalName == "key"));
    }
    [Fact]
    public void ExpiredAndFutureKeysAreIncludedInRevocation()
    {
        var keys = new MemoryKeys(); using var cert = Certificate(); using var certs = Certificates(cert); using var services = Services(keys, certs);
        var manager = services.GetRequiredService<IKeyManager>(); var now = DateTimeOffset.UtcNow;
        var expired = manager.CreateNewKey(now.AddDays(-100), now.AddDays(-10));
        var future = manager.CreateNewKey(now.AddDays(10), now.AddDays(100));
        var result = SessionKeyRotation.Execute(manager, keys, true, true);
        Assert.Equal(2, result.PreviousKeysRevoked);
        Assert.All(manager.GetAllKeys().Where(x => x.KeyId == expired.KeyId || x.KeyId == future.KeyId), x => Assert.True(x.IsRevoked));
        Assert.Equal(3, keys.GetAllElements().Count(x => x.Name.LocalName == "key"));
    }
    private sealed class FailAfterOneRevocation(IKeyManager inner) : IKeyManager
    {
        private int calls;
        public IKey CreateNewKey(DateTimeOffset activationDate, DateTimeOffset expirationDate) => inner.CreateNewKey(activationDate, expirationDate);
        public IReadOnlyCollection<IKey> GetAllKeys() => inner.GetAllKeys();
        public CancellationToken GetCacheExpirationToken() => inner.GetCacheExpirationToken();
        public void RevokeAllKeys(DateTimeOffset revocationDate, string? reason = null) => throw new NotSupportedException();
        public void RevokeKey(Guid keyId, string? reason = null)
        {
            if (++calls > 1) throw new InvalidOperationException("sensitive-repository-detail");
            inner.RevokeKey(keyId, reason);
        }
    }
    [Fact]
    public void PartialFailureKeepsRowsAndCanBeRetriedAfterOperatorInspection()
    {
        var keys = new MemoryKeys(); using var cert = Certificate(); using var certs = Certificates(cert); using var services = Services(keys, certs);
        var manager = services.GetRequiredService<IKeyManager>(); var now = DateTimeOffset.UtcNow;
        manager.CreateNewKey(now.AddDays(-10), now.AddDays(10));
        manager.CreateNewKey(now.AddDays(-5), now.AddDays(20));
        var ex = Assert.Throws<InvalidOperationException>(() => SessionKeyRotation.Execute(new FailAfterOneRevocation(manager), keys, true, true));
        Assert.Equal(SessionKeyRotation.FailureMessage, ex.Message);
        Assert.Null(ex.InnerException);
        Assert.DoesNotContain("sensitive-repository-detail", ex.ToString());
        Assert.Equal(3, keys.GetAllElements().Count(x => x.Name.LocalName == "key"));
        Assert.Single(manager.GetAllKeys(), x => x.IsRevoked);
        var retry = SessionKeyRotation.Execute(manager, keys, true, true);
        Assert.Equal(2, retry.PreviousKeysRevoked);
        Assert.Equal(4, keys.GetAllElements().Count(x => x.Name.LocalName == "key"));
        Assert.Single(manager.GetAllKeys(), x => !x.IsRevoked);
    }

}
