using CarCareTracker.Helper;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace CarCareTracker.Logic;

public sealed record OnwardContact(int VehicleId, string Name, string Phone, DateTime ConsentUtc, string ConsentBy, string ConsentHow);
public sealed record OnwardOptOut(string Phone, DateTime AtUtc, string Source);

public sealed class OnwardMessage
{
    public string Id { get; set; } = "";
    public string Phone { get; set; } = "";
    public int VehicleId { get; set; }
    public bool Inbound { get; set; }
    public string Body { get; set; } = "";
    public string Status { get; set; } = "";
    public int ErrorCode { get; set; }
    public string Sid { get; set; } = "";
    public string SentBy { get; set; } = "";
    public DateTime CreatedUtc { get; set; }
    public bool Read { get; set; }
}

public sealed record OnwardSendResult(bool Ok, string Message, OnwardMessage? Text = null);

// One person presses Send, one text is requested. Nothing is scheduled or retried.
// Assumes a single app instance, like the rest of the shop's data.
public sealed class OnwardTexting(IOnwardStore store, IConfiguration config, IHttpClientFactory clients, ILogger<OnwardTexting> logger)
{
    private const string Contacts = "contact", OptOuts = "optout", Messages = "message";
    private readonly SemaphoreSlim gate = new(1, 1);

    public OnwardSms.Settings Settings => OnwardSms.Read(config);

    public OnwardContact? Contact(int vehicleId) => store.Get<OnwardContact>(Contacts, vehicleId.ToString());
    public List<OnwardContact> AllContacts() => store.List<OnwardContact>(Contacts);
    public List<OnwardMessage> AllMessages() => store.List<OnwardMessage>(Messages);
    public OnwardOptOut? OptedOut(string phone) => store.Get<OnwardOptOut>(OptOuts, phone);

    public void SaveContact(OnwardContact contact) => store.Put(Contacts, contact.VehicleId.ToString(), contact);
    public void RemoveContact(int vehicleId) => store.Delete(Contacts, vehicleId.ToString());
    public void OptOut(string phone, string source) => store.Put(OptOuts, phone, new OnwardOptOut(phone, DateTime.UtcNow, source));

    public void MarkRead(string phone)
    {
        foreach (var message in AllMessages().Where(m => m.Phone == phone && m.Inbound && !m.Read))
        {
            message.Read = true;
            store.Put(Messages, message.Id, message);
        }
    }

    // True until a text to this number has been accepted, so the first one says how to stop.
    public bool IsFirst(string phone, IEnumerable<OnwardMessage> messages) =>
        !messages.Any(m => m.Phone == phone && !m.Inbound && OnwardSms.Rank(m.Status) > 0 && m.Status is not ("failed" or "undelivered"));

    public async Task<OnwardSendResult> Send(int vehicleId, string? body, Guid requestId, string sentBy, DateTime utcNow)
    {
        var settings = Settings;
        if (!settings.Ready) return new(false, "Texting isn’t set up yet. Nothing was sent.");
        if (requestId == Guid.Empty) return new(false, "Reload the page and try again. Nothing was sent.");
        var text = (body ?? string.Empty).Trim();
        if (text.Length == 0) return new(false, "Write a message first.");
        if (text.Length > OnwardSms.MaxLength) return new(false, $"Keep it to {OnwardSms.MaxLength} characters. Nothing was sent.");
        if (Regex.IsMatch(text, @"\[[^\]]*\]")) return new(false, "Fill in the part in [brackets] first. Nothing was sent.");

        OnwardMessage message;
        await gate.WaitAsync();
        try
        {
            var id = "o-" + requestId.ToString("N");
            var earlier = store.Get<OnwardMessage>(Messages, id);
            if (earlier is not null) return new(false, "That text was already requested. Check its status below.", earlier);

            var contact = Contact(vehicleId);
            if (contact is null) return new(false, "Add the driver’s number and consent first. Nothing was sent.");
            if (OptedOut(contact.Phone) is not null) return new(false, "This number opted out. Nothing was sent.");
            if (!OnwardSms.WithinHours(utcNow, settings.Zone!))
                return new(false, "Texts go out from 8 AM to 8 PM shop time. Nothing was sent.");

            var all = AllMessages();
            var recent = all.Where(m => !m.Inbound && m.CreatedUtc > utcNow.AddHours(-24)).ToList();
            if (recent.Count(m => m.Phone == contact.Phone) >= OnwardSms.PerNumberPerDay)
                return new(false, $"This number has had {OnwardSms.PerNumberPerDay} texts in 24 hours. Call instead.");
            if (recent.Count >= OnwardSms.ShopPerDay)
                return new(false, "The shop’s daily texting limit is reached. Nothing was sent.");

            message = new OnwardMessage
            {
                Id = id, Phone = contact.Phone, VehicleId = vehicleId, SentBy = sentBy, CreatedUtc = utcNow, Read = true,
                Status = "pending", Body = OnwardSms.Compose(settings.ShopName, text, IsFirst(contact.Phone, all))
            };
            // Recorded before the request, so a crash or timeout still leaves a trace.
            if (!store.TryAdd(Messages, id, message))
                return new(false, "That text was already requested. Check its status below.");
        }
        finally { gate.Release(); }

        return await Request(settings, message);
    }

    private async Task<OnwardSendResult> Request(OnwardSms.Settings settings, OnwardMessage message)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post,
            $"{settings.ApiBase}/2010-04-01/Accounts/{settings.AccountSid}/Messages.json");
        request.Headers.Authorization = new AuthenticationHeaderValue("Basic",
            Convert.ToBase64String(Encoding.ASCII.GetBytes($"{settings.AccountSid}:{settings.AuthToken}")));
        var form = new Dictionary<string, string>
        {
            ["To"] = message.Phone,
            ["Body"] = message.Body,
            ["StatusCallback"] = $"{settings.PublicUrl}/OnwardTextHook/Status?m={message.Id}"
        };
        if (settings.ServiceSid.Length > 0) form["MessagingServiceSid"] = settings.ServiceSid;
        else form["From"] = settings.From;
        request.Content = new FormUrlEncodedContent(form);

        const string unsure = "Couldn’t confirm the text went out. Check with the driver or Twilio before sending again.";
        try
        {
            using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(10));
            var client = clients.CreateClient("onward-sms");
            using var response = await client.SendAsync(request, deadline.Token);
            var payload = await response.Content.ReadAsStringAsync(deadline.Token);
            if (response.StatusCode == HttpStatusCode.Created)
            {
                var sid = JsonText(payload, "sid");
                var status = JsonText(payload, "status");
                var saved = await Update(message.Id, sid, OnwardSms.Rank(status) > 0 ? status : "queued", 0);
                return new(true, "Text handed to Twilio. Delivery status will update here.", saved);
            }
            if ((int)response.StatusCode is >= 400 and < 500)
            {
                var code = JsonNumber(payload, "code");
                // 21610: the recipient has replied STOP to this sender.
                if (code == 21610) OptOut(message.Phone, "Twilio");
                var saved = await Update(message.Id, "", "failed", code);
                return new(false, Explain(code), saved);
            }
            return new(false, unsure, await Update(message.Id, "", "unconfirmed", 0));
        }
        catch (Exception ex) when (ex is HttpRequestException or IOException or OperationCanceledException)
        {
            // The exception text can contain the request address. Log only its kind.
            logger.LogWarning("Onward text request unconfirmed: {Kind}", ex.GetType().Name);
            return new(false, unsure, await Update(message.Id, "", "unconfirmed", 0));
        }
    }

    public async Task<OnwardMessage?> Update(string id, string sid, string status, int errorCode)
    {
        await gate.WaitAsync();
        try
        {
            var message = store.Get<OnwardMessage>(Messages, id);
            if (message is null || message.Inbound) return message;
            if (sid.Length > 0) message.Sid = sid;
            if (OnwardSms.Rank(status) > OnwardSms.Rank(message.Status)
                || (OnwardSms.Rank(status) == 0 && message.Status == "pending"))
            {
                message.Status = status;
                message.ErrorCode = errorCode;
            }
            store.Put(Messages, id, message);
            return message;
        }
        finally { gate.Release(); }
    }

    // Returns false for a repeat delivery of the same webhook.
    public bool Receive(string sid, string from, string body, string? optOutType)
    {
        var phone = OnwardSms.Phone(from) ?? from;
        var text = body.Length > 1600 ? body[..1600] : body;
        // Apply STOP before recording, so a failed write is retried rather than lost.
        var keyword = OnwardSms.Keyword(text, optOutType);
        if (keyword == "stop") OptOut(phone, "Driver reply");
        else if (keyword == "start") store.Delete(OptOuts, phone);
        var vehicle = AllContacts().FirstOrDefault(c => c.Phone == phone)?.VehicleId ?? 0;
        return store.TryAdd(Messages, "i-" + sid, new OnwardMessage
        {
            Id = "i-" + sid, Sid = sid, Phone = phone, VehicleId = vehicle, Inbound = true, Body = text,
            Status = "received", CreatedUtc = DateTime.UtcNow
        });
    }

    public static string Explain(int code) => code switch
    {
        21211 or 21614 => "That doesn’t look like a number that can get texts. Check it.",
        21610 => "This number opted out. Nothing was sent.",
        21608 => "Twilio trial accounts can only text numbers you’ve verified. Nothing was sent.",
        30007 => "The carrier filtered this text. Check your Twilio registration.",
        30034 => "Your Twilio number isn’t registered for US texting yet (A2P 10DLC).",
        30003 or 30005 or 30006 => "The phone couldn’t be reached. Call the driver.",
        0 => "Twilio didn’t accept the text. Check Twilio’s message log.",
        _ => $"Twilio didn’t send this text (error {code}). Check Twilio’s message log."
    };

    private static JsonElement? Property(string payload, string name)
    {
        try
        {
            using var json = JsonDocument.Parse(payload);
            return json.RootElement.ValueKind == JsonValueKind.Object && json.RootElement.TryGetProperty(name, out var value)
                ? value.Clone() : null;
        }
        catch (JsonException) { return null; }
    }
    private static string JsonText(string payload, string name) =>
        Property(payload, name) is { ValueKind: JsonValueKind.String } value ? value.GetString() ?? "" : "";
    private static int JsonNumber(string payload, string name) =>
        Property(payload, name) is { ValueKind: JsonValueKind.Number } value && value.TryGetInt32(out var number) ? number : 0;
}
