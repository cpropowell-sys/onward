using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace CarCareTracker.Logic;

// Separate from the dry-run planner. A root admin can manually send Twilio's built-in
// trial template up to 20 times per staging data lifetime. No fallback or automatic retry.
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

    internal const int AttemptLimit = 20;
    internal const int CooldownSeconds = 12;
    internal enum State { NotStaging, NotConfigured, Unavailable, Exhausted, Ready }
    internal readonly record struct Availability(State State, int Remaining);
    private readonly record struct AttemptSummary(int Count, int NextSlot, DateTime LastClaimUtc);

    internal static bool IsStaging => string.Equals(
        Environment.GetEnvironmentVariable("RAILWAY_ENVIRONMENT_NAME"), "staging", StringComparison.Ordinal);

    private const string EnabledKey = "ONWARD_TWILIO_TRIAL_ENABLED";
    private const string AccountKey = "ONWARD_TWILIO_TRIAL_ACCOUNT_SID";
    private const string TokenKey = "ONWARD_TWILIO_TRIAL_AUTH_TOKEN";
    private const string FromKey = "ONWARD_TWILIO_TRIAL_FROM";
    private const string ToKey = "ONWARD_TWILIO_TRIAL_TO";
    private static string Read(string key) => Environment.GetEnvironmentVariable(key) ?? "";
    private static bool Enabled(string s) => string.Equals(s, "true", StringComparison.Ordinal);
    private static bool ValidSid(string s) => Regex.IsMatch(s, @"\AAC[0-9a-fA-F]{32}\z");
    private static bool ValidFrom(string s) => Regex.IsMatch(s, @"\A\+[1-9][0-9]{6,14}\z");
    private static bool ValidToken(string s) => Regex.IsMatch(s, @"\A[0-9a-fA-F]{32}\z");
    private static bool ValidFrom(string s) => Regex.IsMatch(s, @"\A\+[1-9][0-9]{6,14}\z");
    private static bool ValidTo(string s) => Regex.IsMatch(s, @"\A\+1[2-9][0-9]{2}[2-9][0-9]{6}\z");

    internal static IReadOnlyList<string> SettingIssues()
    {
        var issues = new List<string>();
        if (!IsStaging) return issues;
        if (!Enabled(Read(EnabledKey))) issues.Add(EnabledKey + ": set the value to true.");
        if (!ValidSid(Read(AccountKey))) issues.Add(AccountKey + ": paste the Account SID beginning with AC, not an API Key SID.");
        if (!ValidToken(Read(TokenKey))) issues.Add(TokenKey + ": paste the Primary Auth Token and seal the variable.");
        if (!ValidTo(Read(ToKey))) issues.Add(ToKey + ": enter your verified US number as +1 followed by ten digits, without spaces.");
        if (!ValidFrom(Read(FromKey))) issues.Add(FromKey + ": enter the Twilio trial From number shown in Try out SMS, in + format without spaces.");
        else if (Read(FromKey) == Read(ToKey)) issues.Add(FromKey + ": use the Twilio trial sender, not your recipient number.");
        return issues;
    }

    private static bool ReadSettings(out string sid, out string token, out string to, out string from)
    {
        sid = Read(AccountKey);
        token = Read(TokenKey);
        to = Read(ToKey);
        from = Read(FromKey);
        return IsStaging && Enabled(Read(EnabledKey)) && ValidSid(sid) && ValidToken(token) && ValidTo(to) && ValidFrom(from) && from != to;
    }

    private static string SlotPath(string dataRoot, int slot) =>
        Path.Combine(dataRoot, $"onward-twilio-trial-attempt-{slot:D2}");

    private static DateTime? ClaimTime(string path)
    {
        try
        {
            if ((File.GetAttributes(path) & (FileAttributes.Directory | FileAttributes.ReparsePoint)) != 0)
                throw new IOException("Invalid trial attempt marker.");
            return File.GetLastWriteTimeUtc(path);
        }
        catch (FileNotFoundException) { return null; }
    }

    private static AttemptSummary InspectAttempts(string dataRoot)
    {
        // Preserve the already-used attempt from before the retry feature.
        var original = ClaimTime(Path.Combine(dataRoot, "onward-twilio-trial-attempted"));
        int count = original.HasValue ? 1 : 0;
        int next = 0;
        var last = original ?? DateTime.MinValue;
        for (int slot = 1; slot <= AttemptLimit; slot++)
        {
            var time = ClaimTime(SlotPath(dataRoot, slot));
            if (!time.HasValue)
            {
                if (next == 0) next = slot;
                continue;
            }
            count++;
            if (time.Value > last) last = time.Value;
        }
        return new(count, next, last);
    }

    internal static Availability GetAvailability(string dataRoot)
    {
        if (!IsStaging) return new(State.NotStaging, 0);
        if (!ReadSettings(out _, out _, out _, out _)) return new(State.NotConfigured, 0);
        if (!Directory.Exists(dataRoot)) return new(State.Unavailable, 0);
        try
        {
            int remaining = Math.Max(0, AttemptLimit - InspectAttempts(dataRoot).Count);
            return new(remaining > 0 ? State.Ready : State.Exhausted, remaining);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            return new(State.Unavailable, 0);
        }
    }

    internal static async Task<string> SendAttemptAsync(string dataRoot, CancellationToken cancellationToken,
        HttpClient? testClient = null)
    {
        if (!ReadSettings(out var sid, out var token, out var to, out var from))
            return "The Twilio trial is not configured. No text was requested.";
        if (cancellationToken.IsCancellationRequested)
            return "The request was cancelled before sending.";

        FileStream attemptLock;
        try
        {
            attemptLock = new FileStream(Path.Combine(dataRoot, "onward-twilio-trial-lock"),
                FileMode.OpenOrCreate, FileAccess.Write, FileShare.None);
        }
        catch (IOException)
        {
            return "Another attempt is running or staging storage is unavailable. No new text was requested.";
        }
        catch (UnauthorizedAccessException)
        {
            return "Staging storage is unavailable. No text was requested.";
        }
        // Hold the cross-process lock for the entire request. The durable, exclusive slot
        // is claimed before sending and is never removed, including after timeout/rejection.
        using (attemptLock)
        {
            try
            {
                var attempts = InspectAttempts(dataRoot);
                if (attempts.Count >= AttemptLimit || attempts.NextSlot == 0)
                    return "All 20 trial attempts have been used. No new text was requested.";
                if (DateTime.UtcNow - attempts.LastClaimUtc < TimeSpan.FromSeconds(CooldownSeconds))
                    return $"Wait {CooldownSeconds} seconds between trial sends. No new text was requested.";
                if (cancellationToken.IsCancellationRequested)
                    return "The request was cancelled before sending.";

                using var claim = new FileStream(SlotPath(dataRoot, attempts.NextSlot),
                    FileMode.CreateNew, FileAccess.Write, FileShare.None);
                claim.WriteByte(1);
                claim.Flush(flushToDisk: true);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                return "Staging could not reserve an attempt. No text was requested.";
            }

            return await RequestAsync(sid, token, to, from, cancellationToken, testClient ?? Client);
        }
    }

    private static async Task<string> RequestAsync(string sid, string token, string to, string from,
        CancellationToken cancellationToken, HttpClient client)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post,
            $"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json");
        request.Headers.Authorization = new AuthenticationHeaderValue("Basic",
            Convert.ToBase64String(Encoding.ASCII.GetBytes($"{sid}:{token}")));
        request.Content = new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["To"] = to,
            ["From"] = from,
            ["Body"] = "sms_appointment_reminders"
        });

        // The explicit deadline covers response-body reads as well as receiving headers.
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        deadline.CancelAfter(TimeSpan.FromSeconds(8));
        try
        {
            using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, deadline.Token);
            if (response.StatusCode == HttpStatusCode.Created)
                return "Twilio accepted the trial reminder. Delivery to your phone isn’t confirmed. Check Twilio Logs.";
            if ((int)response.StatusCode is >= 400 and < 500)
            {
                var code = await ReadErrorCodeAsync(response.Content, deadline.Token);
                return code.HasValue
                    ? $"Twilio declined the trial request (code {code.Value}). Check Twilio Logs. Onward won’t retry automatically."
                    : $"Twilio declined the trial request (HTTP {(int)response.StatusCode}). Check Twilio Logs. Onward won’t retry automatically.";
            }
        }
        catch (Exception ex) when (ex is HttpRequestException or IOException or OperationCanceledException)
        {
            // Never log/display provider exceptions, credentials, phone numbers or URLs.
        }
        return "Onward couldn’t confirm Twilio accepted the request. Check Twilio Logs. Onward won’t retry automatically.";
    }

    private static async Task<int?> ReadErrorCodeAsync(HttpContent content, CancellationToken cancellationToken)
    {
        try
        {
            // A small, bounded JSON read. Never return provider-supplied text.
            await content.LoadIntoBufferAsync(8_192, cancellationToken);
            using var json = JsonDocument.Parse(await content.ReadAsByteArrayAsync(cancellationToken));
            if (json.RootElement.ValueKind == JsonValueKind.Object &&
                json.RootElement.TryGetProperty("code", out var value) &&
                value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out int code) &&
                code is >= 10000 and <= 99999)
                return code;
        }
        catch (Exception ex) when (ex is HttpRequestException or IOException or OperationCanceledException or JsonException) { }
        return null;
    }
}
