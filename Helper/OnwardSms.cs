using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace CarCareTracker.Helper;

// Rules for driver texting that don't depend on storage or the network.
public static class OnwardSms
{
    public const int MaxLength = 480;
    public const int PerNumberPerDay = 10;
    public const int ShopPerDay = 200;
    public const int OpensHour = 8;
    public const int ClosesHour = 20;
    public const string StopLine = "Reply STOP to opt out.";

    public sealed record Settings(bool Enabled, string AccountSid, string AuthToken, string From,
        string ServiceSid, string PublicUrl, string ShopName, TimeZoneInfo? Zone, string ApiBase)
    {
        // Names the missing or malformed variables. Never includes their values.
        public IReadOnlyList<string> Problems { get; init; } = Array.Empty<string>();
        public bool Ready => Problems.Count == 0;
    }

    public static Settings Read(IConfiguration config)
    {
        string Value(string key) => (config["ONWARD_SMS_" + key] ?? string.Empty).Trim();
        var problems = new List<string>();
        var enabled = Value("ENABLED").Equals("true", StringComparison.OrdinalIgnoreCase);
        if (!enabled) problems.Add("ONWARD_SMS_ENABLED: set to true");
        var sid = Value("ACCOUNT_SID");
        if (!Regex.IsMatch(sid, @"\AAC[0-9a-fA-F]{32}\z")) problems.Add("ONWARD_SMS_ACCOUNT_SID: the Account SID, starting AC");
        var token = Value("AUTH_TOKEN");
        if (!Regex.IsMatch(token, @"\A[0-9a-fA-F]{32}\z")) problems.Add("ONWARD_SMS_AUTH_TOKEN: the Auth Token");
        var from = Value("FROM");
        var service = Value("MESSAGING_SERVICE_SID");
        if (!Regex.IsMatch(service, @"\AMG[0-9a-fA-F]{32}\z") && !Regex.IsMatch(from, @"\A\+[1-9][0-9]{6,14}\z"))
            problems.Add("ONWARD_SMS_FROM: your Twilio number as +1..., or ONWARD_SMS_MESSAGING_SERVICE_SID");
        var url = Value("PUBLIC_URL").TrimEnd('/');
        if (!Uri.TryCreate(url, UriKind.Absolute, out var parsed) || !(parsed.Scheme == "https" || (parsed.Scheme == "http" && parsed.IsLoopback)))
            problems.Add("ONWARD_SMS_PUBLIC_URL: this site's https address");
        var shop = Value("SHOP_NAME");
        if (shop.Length == 0 || shop.Length > 40) problems.Add("ONWARD_SMS_SHOP_NAME: the name drivers know you by (40 characters or fewer)");
        TimeZoneInfo? zone = null;
        try { if (Value("TIME_ZONE").Length > 0) zone = TimeZoneInfo.FindSystemTimeZoneById(Value("TIME_ZONE")); }
        catch (Exception ex) when (ex is TimeZoneNotFoundException or InvalidTimeZoneException) { }
        if (zone is null) problems.Add("ONWARD_SMS_TIME_ZONE: for example America/Los_Angeles");
        // A stand-in provider is allowed for testing only when it runs on this machine.
        var api = Value("API_BASE").TrimEnd('/');
        if (!(Uri.TryCreate(api, UriKind.Absolute, out var test) && test.IsLoopback)) api = "https://api.twilio.com";
        return new Settings(enabled, sid, token, from, service, url, shop, zone, api) { Problems = problems };
    }

    // US and Canadian mobile numbers, stored as +1XXXXXXXXXX.
    public static string? Phone(string? value)
    {
        if (string.IsNullOrWhiteSpace(value) || !Regex.IsMatch(value, @"\A[\d\s().+-]+\z")) return null;
        var digits = Regex.Replace(value, @"\D", "");
        if (digits.Length == 10) digits = "1" + digits;
        return Regex.IsMatch(digits, @"\A1[2-9]\d{2}[2-9]\d{6}\z") ? "+" + digits : null;
    }

    public static string Pretty(string phone) => phone.Length == 12 && phone.StartsWith("+1")
        ? $"({phone[2..5]}) {phone[5..8]}-{phone[8..]}" : phone;

    public static string ThreadId(string phone) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(phone)))[..24].ToLowerInvariant();

    public static bool WithinHours(DateTime utc, TimeZoneInfo zone)
    {
        var hour = TimeZoneInfo.ConvertTimeFromUtc(utc, zone).Hour;
        return hour >= OpensHour && hour < ClosesHour;
    }

    public static string Compose(string shop, string body, bool first) =>
        shop + ": " + body.Trim() + (first ? " " + StopLine : "");

    // "stop", "start" or null. Errs towards stopping.
    public static string? Keyword(string? body, string? twilioOptOutType = null)
    {
        if (string.Equals(twilioOptOutType, "STOP", StringComparison.OrdinalIgnoreCase)) return "stop";
        if (string.Equals(twilioOptOutType, "START", StringComparison.OrdinalIgnoreCase)) return "start";
        var text = Regex.Replace((body ?? string.Empty).ToLowerInvariant().Replace('’', '\''), @"[^a-z' ]", " ");
        text = Regex.Replace(text, @"\s+", " ").Trim();
        if (text is "stop" or "stopall" or "stop all" or "unsubscribe" or "cancel" or "end" or "quit" or "revoke" or "optout" or "opt out"
            || Regex.IsMatch(text, @"\b(stop (texting|messaging|sending)|(don't|dont|do not) (text|message)|unsubscribe|remove me)\b"))
            return "stop";
        // "Yes" usually answers a question here, so it never turns texting back on.
        return text is "start" or "unstop" ? "start" : null;
    }

    // Delivery states only move forward, because callbacks can arrive out of order.
    public static int Rank(string status) => status switch
    {
        "pending" or "unconfirmed" => 0,
        "accepted" or "scheduled" or "queued" => 1,
        "sending" => 2,
        "sent" => 3,
        "delivered" or "undelivered" or "failed" or "canceled" => 4,
        "read" => 5,
        _ => -1
    };

    // https://www.twilio.com/docs/usage/webhooks/webhooks-security
    public static string Signature(string token, string url, IEnumerable<KeyValuePair<string, string>> form)
    {
        var data = new StringBuilder(url);
        foreach (var pair in form.OrderBy(x => x.Key, StringComparer.Ordinal))
            data.Append(pair.Key).Append(pair.Value);
        using var hmac = new HMACSHA1(Encoding.UTF8.GetBytes(token));
        return Convert.ToBase64String(hmac.ComputeHash(Encoding.UTF8.GetBytes(data.ToString())));
    }

    public static bool SignatureMatches(string expected, string? given) =>
        given is not null && CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(given));
}
