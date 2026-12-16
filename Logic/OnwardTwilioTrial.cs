using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.RegularExpressions;

namespace CarCareTracker.Logic;

// Separate from the dry-run planner. A root admin can manually send Twilio's built-in
// trial template once per staging data lifetime. No fallback to a regular SMS request.
// https://www.twilio.com/docs/usage/trials/try-out-sms
internal static class OnwardTwilioTrial
{
    private static readonly HttpClient Client = new(new SocketsHttpHandler
    {
        AllowAutoRedirect = false,
        UseCookies = false,
        PooledConnectionLifetime = TimeSpan.FromMinutes(5)
    })
    {
        Timeout = TimeSpan.FromSeconds(8)
    };

    internal enum State { NotStaging, NotConfigured, Unavailable, AlreadyAttempted, Ready }

    internal static bool IsStaging => string.Equals(
        Environment.GetEnvironmentVariable("RAILWAY_ENVIRONMENT_NAME"), "staging", StringComparison.Ordinal);

    private static bool ReadSettings(out string sid, out string token, out string to)
    {
        sid = Environment.GetEnvironmentVariable("ONWARD_TWILIO_TRIAL_ACCOUNT_SID") ?? "";
        token = Environment.GetEnvironmentVariable("ONWARD_TWILIO_TRIAL_AUTH_TOKEN") ?? "";
        to = Environment.GetEnvironmentVariable("ONWARD_TWILIO_TRIAL_TO") ?? "";
        // This validates the format, not ownership or Twilio verification.
        return IsStaging
            && string.Equals(Environment.GetEnvironmentVariable("ONWARD_TWILIO_TRIAL_ENABLED"), "true", StringComparison.Ordinal)
            && Regex.IsMatch(sid, @"\AAC[0-9a-fA-F]{32}\z")
            && Regex.IsMatch(token, @"\A[0-9a-fA-F]{32}\z")
            && Regex.IsMatch(to, @"\A\+1[2-9][0-9]{2}[2-9][0-9]{6}\z");
    }

    private static string MarkerPath(string dataRoot) => Path.Combine(dataRoot, "onward-twilio-trial-attempted");

    internal static State GetState(string dataRoot) =>
        !IsStaging ? State.NotStaging :
        !ReadSettings(out _, out _, out _) ? State.NotConfigured :
        !Directory.Exists(dataRoot) ? State.Unavailable :
        File.Exists(MarkerPath(dataRoot)) ? State.AlreadyAttempted :
        State.Ready;

    internal static async Task<string> SendOnceAsync(string dataRoot, CancellationToken cancellationToken,
        HttpClient? testClient = null)
    {
        if (!ReadSettings(out var sid, out var token, out var to))
            return "The Twilio trial is not configured. No text was requested.";
        if (cancellationToken.IsCancellationRequested)
            return "The request was cancelled before sending.";

        var marker = MarkerPath(dataRoot);
        try
        {
            // Never remove the claim, including after timeout or rejection. No retry.
            // Keep it in staging app data; recreating that data will remove this guard.
            using var file = new FileStream(marker, FileMode.CreateNew, FileAccess.Write, FileShare.None);
            file.WriteByte(1);
            file.Flush(flushToDisk: true);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            return File.Exists(marker)
                ? "The one trial attempt is already used. No new text was requested."
                : "Staging could not reserve the one trial attempt. No text was requested.";
        }

        using var request = new HttpRequestMessage(HttpMethod.Post,
            $"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json");
        request.Headers.Authorization = new AuthenticationHeaderValue("Basic",
            Convert.ToBase64String(Encoding.ASCII.GetBytes($"{sid}:{token}")));
        request.Content = new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["To"] = to,
            ["Body"] = "sms_appointment_reminders"
        });

        try
        {
            // Ignore the provider's response body; it can contain phone numbers.
            using var response = await (testClient ?? Client).SendAsync(request,
                HttpCompletionOption.ResponseHeadersRead, cancellationToken);
            if (response.StatusCode == HttpStatusCode.Created)
                return "Twilio accepted the trial reminder. Check your phone or Twilio Logs for delivery.";
            if ((int)response.StatusCode is >= 400 and < 500)
                return "Twilio declined the trial request. Check Twilio Logs. Onward won’t retry.";
        }
        catch (Exception ex) when (ex is HttpRequestException or IOException or OperationCanceledException)
        {
            // Never log/display provider exceptions, credentials, phone numbers or URLs.
        }
        return "Onward couldn’t confirm Twilio accepted the request. Check Twilio Logs. Onward won’t retry.";
    }
}
