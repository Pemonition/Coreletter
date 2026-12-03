using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using Microsoft.AspNetCore.DataProtection;

namespace RadarPlural.Api;

/// <summary>Optional, explicitly provisioned certificate encryption for newly persisted key-ring entries.</summary>
public sealed class DataProtectionCertificates : IDisposable
{
    public const string InvalidConfigurationMessage = "Invalid Data Protection certificate configuration. Startup stopped; check the operator runbook.";
    private readonly X509Certificate2? current;
    private readonly X509Certificate2? previous;
    public bool Enabled => current is not null;

    private DataProtectionCertificates(X509Certificate2? current, X509Certificate2? previous)
    {
        this.current = current;
        this.previous = previous;
    }

    public static DataProtectionCertificates Load(IConfiguration configuration)
    {
        var encoded = configuration["DataProtection:CertificateBase64"];
        var password = configuration["DataProtection:CertificatePassword"];
        var previousEncoded = configuration["DataProtection:PreviousCertificateBase64"];
        var previousPassword = configuration["DataProtection:PreviousCertificatePassword"];
        if (encoded is null && password is null && previousEncoded is null && previousPassword is null)
            return new(null, null);

        X509Certificate2? current = null, previous = null;
        try
        {
            if (string.IsNullOrWhiteSpace(encoded) || (previousEncoded is null && previousPassword is not null))
                throw new CryptographicException();
            current = LoadCertificate(encoded, password);
            if (previousEncoded is not null) previous = LoadCertificate(previousEncoded, previousPassword);
            return new(current, previous);
        }
        catch (Exception ex) when (ex is CryptographicException or FormatException or ArgumentException)
        {
            current?.Dispose(); previous?.Dispose();
            // Do not include configuration values, loader messages or nested exceptions in startup logs.
            throw new InvalidOperationException(InvalidConfigurationMessage);
        }
    }

    private static X509Certificate2 LoadCertificate(string encoded, string? password)
    {
        if (encoded.Length > 131072) throw new CryptographicException();
        var bytes = Convert.FromBase64String(encoded);
        X509Certificate2? certificate = null;
        try
        {
            certificate = X509CertificateLoader.LoadPkcs12(bytes, password, X509KeyStorageFlags.EphemeralKeySet);
            var now = DateTime.UtcNow;
            using var rsa = certificate.GetRSAPrivateKey();
            if (!certificate.HasPrivateKey || rsa is null || rsa.KeySize < 2048 || certificate.NotBefore.ToUniversalTime() > now || certificate.NotAfter.ToUniversalTime() <= now)
                throw new CryptographicException();
            var usage = certificate.Extensions.OfType<X509KeyUsageExtension>().FirstOrDefault();
            if (usage is not null && !usage.KeyUsages.HasFlag(X509KeyUsageFlags.KeyEncipherment))
                throw new CryptographicException();
            return certificate;
        }
        catch
        {
            certificate?.Dispose();
            throw;
        }
        finally { CryptographicOperations.ZeroMemory(bytes); }
    }

    public void Configure(IDataProtectionBuilder builder)
    {
        if (current is null) return;
        builder.ProtectKeysWithCertificate(current);
        if (previous is not null) builder.UnprotectKeysWithAnyCertificate(current, previous);
    }

    public void Dispose() { current?.Dispose(); previous?.Dispose(); }
}
