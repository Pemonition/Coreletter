using Npgsql;

namespace RadarPlural.Api;

// Provedores gerenciados entregam postgresql://usuario:senha@host:porta/banco; o Npgsql espera chave=valor.
public static class DatabaseUrl
{
    public static string ToNpgsql(string value)
    {
        try
        {
            if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) || uri.Scheme is not ("postgres" or "postgresql"))
            {
                var raw = new NpgsqlConnectionStringBuilder(value);
                if (!HasNeonHost(raw.Host)) return value; // Preserve valid local/internal strings byte for byte.
                raw.SslMode = SslMode.VerifyFull;
                return raw.ConnectionString;
            }
            var credentials = uri.UserInfo.Split(':', 2);
            var builder = new NpgsqlConnectionStringBuilder
            {
                Host = uri.Host,
                Port = uri.IsDefaultPort || uri.Port < 0 ? 5432 : uri.Port,
                Database = Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/')),
                Username = Uri.UnescapeDataString(credentials[0]),
                Password = credentials.Length > 1 ? Uri.UnescapeDataString(credentials[1]) : null
            };
            var seenMode = false;
            foreach (var pair in uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
            {
                var parts = pair.Split('=', 2);
                if (!Uri.UnescapeDataString(parts[0]).Equals("sslmode", StringComparison.OrdinalIgnoreCase)) continue;
                if (seenMode || parts.Length != 2) throw InvalidConfiguration();
                seenMode = true;
                builder.SslMode = Uri.UnescapeDataString(parts[1]).Trim().ToLowerInvariant() switch
                {
                    "disable" => SslMode.Disable,
                    "allow" => SslMode.Allow,
                    "prefer" => SslMode.Prefer,
                    "require" => SslMode.Require,
                    "verify-ca" or "verifyca" => SslMode.VerifyCA,
                    "verify-full" or "verifyfull" => SslMode.VerifyFull,
                    _ => throw InvalidConfiguration()
                };
            }
            // This managed-provider policy is shared by API and Worker. Never weaken local/Docker connections.
            if (HasNeonHost(builder.Host)) builder.SslMode = SslMode.VerifyFull;
            return builder.ConnectionString;
        }
        catch (Exception error) when (error is ArgumentException or FormatException)
        {
            // Configuration may include passwords: do not attach parser exceptions or echo input values.
            throw InvalidConfiguration();
        }
    }

    private static bool HasNeonHost(string? hosts) => (hosts ?? "").Split(',').Any(value =>
    {
        var host = value.Trim();
        var separator = host.LastIndexOf(':');
        if (separator > 0 && int.TryParse(host[(separator + 1)..], out _)) host = host[..separator];
        host = host.TrimEnd('.');
        return host.Length > ".neon.tech".Length && host.EndsWith(".neon.tech", StringComparison.OrdinalIgnoreCase);
    });

    private static InvalidOperationException InvalidConfiguration() => new("Invalid PostgreSQL connection configuration.");
}
