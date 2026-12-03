using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using RadarPlural.Api;

namespace RadarPlural.Tests;

public class AuthenticationSecurityTests
{
    [Fact]
    public void PasswordPolicyUpgradesLegacyHashesWithoutRejectingValidPasswords()
    {
        var member = new Member();
        var legacy = new PasswordHasher<Member>();
        var oldHash = legacy.HashPassword(member, "FictionalPassword123!");
        var options = new PasswordHasherOptions();
        AuthenticationSecurity.ConfigurePasswordHasher(options);
        var current = new PasswordHasher<Member>(Microsoft.Extensions.Options.Options.Create(options));
        Assert.Equal(210_000, options.IterationCount);
        Assert.Equal(PasswordVerificationResult.SuccessRehashNeeded,
            current.VerifyHashedPassword(member, oldHash, "FictionalPassword123!"));
        Assert.Equal(PasswordVerificationResult.Success,
            current.VerifyHashedPassword(member, current.HashPassword(member, "FictionalPassword123!"), "FictionalPassword123!"));
        Assert.Equal(PasswordVerificationResult.Failed,
            current.VerifyHashedPassword(member, oldHash, "WrongPassword123!"));
    }

    [Fact]
    public void ActiveSessionsStillExpireAfterEightHours()
    {
        var options = new CookieAuthenticationOptions();
        AuthenticationSecurity.ConfigureSession(options);
        Assert.Equal(TimeSpan.FromHours(8), options.ExpireTimeSpan);
        Assert.False(options.SlidingExpiration);
    }
}
