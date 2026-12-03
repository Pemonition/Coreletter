using System.Diagnostics;
using System.Net;
using System.Net.Sockets;

namespace RadarPlural.Tests;

// Sobe a API real (processo separado) contra o banco de integração; usado pelos testes HTTP ponta a ponta.
internal sealed class ApiServer : IAsyncDisposable
{
    private readonly Process process;
    public string BaseUrl { get; }

    private ApiServer(Process process, string baseUrl)
    {
        this.process = process;
        BaseUrl = baseUrl;
    }

    public static async Task<ApiServer> StartAsync(string connectionString, string? bootstrapAdminEmail = null)
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();

        var apiDll = Path.Combine(AppContext.BaseDirectory, "RadarPlural.Api.dll");
        var psi = new ProcessStartInfo("dotnet", $"exec \"{apiDll}\"")
        {
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            CreateNoWindow = true,
        };
        psi.Environment["PORT"] = port.ToString();
        psi.Environment["ASPNETCORE_ENVIRONMENT"] = "Development";
        psi.Environment["ConnectionStrings__Default"] = connectionString;
        psi.Environment["Database__MigrateOnStartup"] = "false";
        if (!string.IsNullOrWhiteSpace(bootstrapAdminEmail))
            psi.Environment["BootstrapAdminEmail"] = bootstrapAdminEmail;

        var process = Process.Start(psi) ?? throw new InvalidOperationException("Não foi possível iniciar RadarPlural.Api.");
        // Drain redirected pipes continuously: startup/EF diagnostics can otherwise fill
        // the pipe and block the child before Kestrel starts listening.
        var output = new System.Text.StringBuilder();
        var errors = new System.Text.StringBuilder();
        process.OutputDataReceived += (_, e) => { if (e.Data is not null) lock (output) output.AppendLine(e.Data); };
        process.ErrorDataReceived += (_, e) => { if (e.Data is not null) lock (errors) errors.AppendLine(e.Data); };
        process.BeginOutputReadLine();
        process.BeginErrorReadLine();
        var baseUrl = $"http://127.0.0.1:{port}";
        var server = new ApiServer(process, baseUrl);

        using var probe = new HttpClient { BaseAddress = new Uri(baseUrl) };
        var deadline = DateTime.UtcNow.AddSeconds(15);
        while (DateTime.UtcNow < deadline)
        {
            if (process.HasExited)
            {
                var stderr = errors.ToString() + output.ToString();
                throw new InvalidOperationException($"API encerrou prematuramente ({process.ExitCode}): {stderr}");
            }
            try
            {
                var health = await probe.GetAsync("/api/health");
                if (health.IsSuccessStatusCode) return server;
            }
            catch
            {
                // API ainda subindo.
            }
            await Task.Delay(100);
        }

        await server.DisposeAsync();
        throw new TimeoutException("API não respondeu em /api/health no tempo esperado. " + errors + output);
    }

    public HttpClient CreateClient() => new(new HttpClientHandler { CookieContainer = new CookieContainer() })
    {
        BaseAddress = new Uri(BaseUrl)
    };

    public async ValueTask DisposeAsync()
    {
        if (!process.HasExited)
        {
            process.Kill(entireProcessTree: true);
            await process.WaitForExitAsync();
        }
        process.Dispose();
    }
}
