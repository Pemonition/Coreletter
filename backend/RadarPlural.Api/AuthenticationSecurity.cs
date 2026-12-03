using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;

namespace RadarPlural.Api;

public static class AuthenticationSecurity
{
    public static void ConfigurePasswordHasher(PasswordHasherOptions options)
    {
        options.CompatibilityMode = PasswordHasherCompatibilityMode.IdentityV3;
        options.IterationCount = 210_000;
    }

    public static void ConfigureSession(CookieAuthenticationOptions options)
    {
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        // Activity must not indefinitely extend a stolen ticket.
        options.SlidingExpiration = false;
    }
}
