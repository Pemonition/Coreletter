using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.AspNetCore.DataProtection.Repositories;

namespace RadarPlural.Api;

public record SessionKeyRotationResult(int ProtectedKeysCreated, int PreviousKeysRevoked);

/// <summary>Explicit operator-only operation. No row deletion; not an atomic multi-key transaction.</summary>
public static class SessionKeyRotation
{
    public const string GuardMessage = "Session-key rotation requires --acknowledge-session-logout and a valid configured certificate. No rotation was performed.";
    public const string FailureMessage = "Session-key rotation did not complete. Writes may have occurred; inspect the operator runbook before retrying.";

    public static SessionKeyRotationResult Execute(IKeyManager manager, IXmlRepository repository, bool acknowledged, bool certificateEnabled)
    {
        if (!acknowledged || !certificateEnabled) throw new InvalidOperationException(GuardMessage);
        try
        {
            // Expired and future keys can still unprotect data, so all previously non-revoked keys are included.
            var previous = manager.GetAllKeys().Where(key => !key.IsRevoked).Select(key => key.KeyId).ToHashSet();
            var now = DateTimeOffset.UtcNow;
            var created = manager.CreateNewKey(now, now.AddDays(90));
            var persisted = repository.GetAllElements().SingleOrDefault(element =>
                element.Name.LocalName == "key" && (string?)element.Attribute("id") == created.KeyId.ToString());
            if (persisted is null || !persisted.Descendants().Any(x => x.Name.LocalName == "encryptedSecret") ||
                persisted.Descendants().Any(x => x.Name.LocalName == "masterKey"))
                throw new InvalidOperationException();

            var reloaded = manager.GetAllKeys();
            var replacement = reloaded.Single(key => key.KeyId == created.KeyId);
            if (replacement.IsRevoked || replacement.CreateEncryptor() is null ||
                !reloaded.Where(key => !key.IsRevoked).Select(key => key.KeyId).ToHashSet().SetEquals(previous.Append(created.KeyId)))
                throw new InvalidOperationException();

            // Only after confirming persisted encryption and readback. Stop other writers before invoking this CLI.
            foreach (var keyId in previous)
                manager.RevokeKey(keyId, "Controlled session-key rotation; operator acknowledged session logout.");
            var after = manager.GetAllKeys();
            if (after.Single(key => key.KeyId == created.KeyId).IsRevoked ||
                after.Where(key => previous.Contains(key.KeyId)).Any(key => !key.IsRevoked))
                throw new InvalidOperationException();
            return new(1, previous.Count);
        }
        catch
        {
            // Framework exceptions may include key IDs, certificate details or repository configuration.
            throw new InvalidOperationException(FailureMessage);
        }
    }
}
