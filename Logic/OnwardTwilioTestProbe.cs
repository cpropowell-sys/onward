using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace CarCareTracker.Logic;

// Manual negative control only. No connection to reminders, records or background jobs.
// https://www.twilio.com/docs/iam/test-credentials
internal static class OnwardTwilioTestProbe
{
    // Avoid factory request logging: the Twilio URL contains the account SID.
    private static readonly HttpClient Client = new(new SocketsHttpHandler
    {
        AllowAutoRedirect = false,
        UseCookies = false,
        PooledConnectionLifetime = TimeSpan.FromMinutes(5)
    })
    {
        Timeout = TimeSpan.FromSeconds(8),
        MaxResponseContentBufferSize = 16_384
    };

    private static bool ReadSettings(out string sid, out string token)
    {
        sid = Environment.GetEnvironmentVariable("ONWARD_TWILIO_TEST_ACCOUNT_SID") ?? "";
        token = Environment.GetEnvironmentVariable("ONWARD_TWILIO_TEST_AUTH_TOKEN") ?? "";
        return string.Equals(Environment.GetEnvironmentVariable("ONWARD_TWILIO_TEST_ENABLED"), "true", StringComparison.OrdinalIgnoreCase)
            && Regex.IsMatch(sid, @"\AAC[0-9a-fA-F]{32}\z")
            && Regex.IsMatch(token, @"\A[0-9a-fA-F]{32}\z");
    }

    internal static bool Ready => ReadSettings(out _, out _);

    internal static async Task<string> CheckAsync(CancellationToken cancellationToken, HttpClient? testClient = null)
    {
        if (!ReadSettings(out var sid, out var token))
            return "Twilio test unavailable. Check the test settings in Railway.";

        using var request = new HttpRequestMessage(HttpMethod.Post,
            $"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json");
        request.Headers.Authorization = new AuthenticationHeaderValue("Basic",
            Convert.ToBase64String(Encoding.ASCII.GetBytes($"{sid}:{token}")));
        request.Content = new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["From"] = "+15005550006",
            ["To"] = "+15005550009",
            ["Body"] = "Onward connection test"
        });

        try
        {
            using var response = await (testClient ?? Client).SendAsync(request, cancellationToken);
            if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
                return "Twilio denied access. Check the test credentials in Railway.";
            if (response.StatusCode == HttpStatusCode.BadRequest)
            {
                using var json = JsonDocument.Parse(await response.Content.ReadAsByteArrayAsync(cancellationToken));
                if (json.RootElement.ValueKind == JsonValueKind.Object &&
                    json.RootElement.TryGetProperty("code", out var error) && error.ValueKind == JsonValueKind.Number &&
                    error.TryGetInt32(out int code) && code == 21614)
                    return "Connection check passed. Twilio rejected the test number as expected (21614). No text was sent.";
            }
        }
        catch (Exception ex) when (ex is HttpRequestException or IOException or OperationCanceledException or JsonException)
        {
            // Do not log or display exceptions, URLs, headers or provider messages.
            return "Couldn’t verify the Twilio connection. Try again later.";
        }
        return "Unexpected Twilio response. Confirm you’re using test credentials before trying again.";
    }
}
