using CarCareTracker.External.Interfaces;
using CarCareTracker.Helper;
using CarCareTracker.Logic;
using CarCareTracker.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace CarCareTracker.Controllers
{
    // Driver texting for signed-in shop staff. Phone numbers never travel in a URL.
    [Authorize]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public class OnwardTextController : Controller
    {
        private readonly OnwardTexting _texting;
        private readonly IVehicleDataAccess _vehicles;
        private readonly IUserLogic _userLogic;
        private readonly IConfigHelper _config;

        public OnwardTextController(OnwardTexting texting, IVehicleDataAccess vehicles, IUserLogic userLogic, IConfigHelper config)
        {
            _texting = texting;
            _vehicles = vehicles;
            _userLogic = userLogic;
            _config = config;
        }

        private int GetUserID() => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty);
        private bool Can(int vehicleId, HouseholdPermission permission) =>
            vehicleId != default && _userLogic.UserCanEditVehicle(GetUserID(), vehicleId, permission);
        private bool Root => User.IsInRole(nameof(UserData.IsRootUser));

        // With sign-in off every visitor is treated as the owner, so texting stays closed.
        private bool SignedIn => _config.GetServerAuthEnabled() && User.IsInRole("CookieAuth");

        private IActionResult NeedSignIn() => Json(new { success = false, signIn = true,
            message = "Turn on sign-in and sign in to use texting." });

        // A conversation belongs to one number. The viewer needs access to every vehicle on it.
        private bool CanSee(string phone, List<OnwardContact> contacts, List<OnwardMessage> messages, HouseholdPermission permission)
        {
            var ids = contacts.Where(c => c.Phone == phone).Select(c => c.VehicleId)
                .Concat(messages.Where(m => m.Phone == phone && m.VehicleId != 0).Select(m => m.VehicleId))
                .Distinct().ToList();
            return ids.Count == 0 ? Root : ids.All(id => Can(id, permission));
        }

        private static string CarName(Vehicle v) => string.Join(" ", new[] { v.Year.ToString(), v.Make, v.Model }
            .Where(x => !string.IsNullOrWhiteSpace(x)));

        private static object Text(OnwardMessage m) => new
        {
            id = m.Id,
            inbound = m.Inbound,
            body = m.Body,
            status = m.Status == "pending" && m.CreatedUtc < DateTime.UtcNow.AddMinutes(-1) ? "unconfirmed" : m.Status,
            problem = m.Status is "failed" or "undelivered" ? OnwardTexting.Explain(m.ErrorCode) : "",
            by = m.SentBy,
            at = DateTime.SpecifyKind(m.CreatedUtc, DateTimeKind.Utc).ToString("o")
        };

        [HttpGet]
        public IActionResult Inbox()
        {
            if (!SignedIn) return NeedSignIn();
            var settings = _texting.Settings;
            var contacts = _texting.AllContacts();
            var messages = _texting.AllMessages();
            var vehicles = _vehicles.GetVehicles().ToDictionary(v => v.Id);
            var threads = messages.GroupBy(m => m.Phone)
                .Where(g => CanSee(g.Key, contacts, messages, HouseholdPermission.View))
                .Select(g =>
                {
                    var last = g.OrderByDescending(m => m.CreatedUtc).First();
                    var contact = contacts.FirstOrDefault(c => c.Phone == g.Key);
                    var vehicleId = contact?.VehicleId ?? last.VehicleId;
                    var car = vehicles.GetValueOrDefault(vehicleId);
                    return new
                    {
                        id = OnwardSms.ThreadId(g.Key),
                        name = contact?.Name ?? OnwardSms.Pretty(g.Key),
                        vehicleId = car is null ? 0 : vehicleId,
                        plate = car is null ? "" : StaticHelper.GetVehicleIdentifier(car),
                        car = car is null ? "" : CarName(car),
                        last = Text(last),
                        unread = g.Count(m => m.Inbound && !m.Read),
                        optedOut = _texting.OptedOut(g.Key) is not null,
                        vehicles = contacts.Where(c => c.Phone == g.Key).Select(c => c.VehicleId).ToList(),
                        when = last.CreatedUtc
                    };
                })
                .OrderByDescending(t => t.when)
                .ToList();
            return Json(new
            {
                success = true,
                ready = settings.Ready,
                // Setup details are for the owner only.
                problems = Root ? settings.Problems : Array.Empty<string>(),
                inboundUrl = Root && settings.PublicUrl.Length > 0 ? settings.PublicUrl + "/OnwardTextHook/Inbound" : "",
                threads
            });
        }

        private IActionResult Conversation(string? phone, int vehicleId, OnwardContact? contact)
        {
            var settings = _texting.Settings;
            var messages = _texting.AllMessages();
            var history = phone is null ? new List<OnwardMessage>() : messages.Where(m => m.Phone == phone).OrderBy(m => m.CreatedUtc).ToList();
            var car = vehicleId == 0 ? null : _vehicles.GetVehicleById(vehicleId);
            var exists = car is not null && car.Id != default;
            return Json(new
            {
                success = true,
                ready = settings.Ready,
                vehicleId = exists ? vehicleId : 0,
                plate = exists ? StaticHelper.GetVehicleIdentifier(car!) : "",
                car = exists ? CarName(car!) : "",
                threadId = phone is null ? "" : OnwardSms.ThreadId(phone),
                contact = contact is null ? null : new
                {
                    name = contact.Name,
                    phone = OnwardSms.Pretty(contact.Phone),
                    consent = $"{contact.ConsentHow}, recorded by {contact.ConsentBy} on {contact.ConsentUtc:MMM d, yyyy}"
                },
                number = phone is null ? "" : OnwardSms.Pretty(phone),
                optedOut = phone is not null && _texting.OptedOut(phone) is not null,
                canSend = contact is not null && Can(contact.VehicleId, HouseholdPermission.Edit),
                canEdit = exists && Can(vehicleId, HouseholdPermission.Edit),
                shop = settings.ShopName,
                first = phone is null || _texting.IsFirst(phone, messages),
                stopLine = OnwardSms.StopLine,
                max = OnwardSms.MaxLength,
                unread = history.Count(m => m.Inbound && !m.Read),
                messages = history.Select(Text)
            });
        }

        [HttpGet]
        public IActionResult ForVehicle(int vehicleId)
        {
            if (!SignedIn) return NeedSignIn();
            if (!Can(vehicleId, HouseholdPermission.View)) return Json(OperationResponse.Failed("Access Denied"));
            var contact = _texting.Contact(vehicleId);
            var phone = contact?.Phone;
            // Don't reveal a shared number's other conversations to someone without access to them.
            if (phone is not null && !CanSee(phone, _texting.AllContacts(), _texting.AllMessages(), HouseholdPermission.View))
                return Json(OperationResponse.Failed("This number is shared with a vehicle you can’t access."));
            return Conversation(phone, vehicleId, contact);
        }

        [HttpGet]
        public IActionResult Thread(string id)
        {
            if (!SignedIn) return NeedSignIn();
            var contacts = _texting.AllContacts();
            var messages = _texting.AllMessages();
            var phone = messages.Select(m => m.Phone).Distinct().FirstOrDefault(p => OnwardSms.ThreadId(p) == id);
            if (phone is null || !CanSee(phone, contacts, messages, HouseholdPermission.View))
                return Json(OperationResponse.Failed("This conversation is no longer available."));
            var contact = contacts.FirstOrDefault(c => c.Phone == phone);
            var vehicleId = contact?.VehicleId ?? messages.LastOrDefault(m => m.Phone == phone && m.VehicleId != 0)?.VehicleId ?? 0;
            return Conversation(phone, vehicleId, contact);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public IActionResult SaveContact(int vehicleId, string? name, string? phone, string? how, bool agreed)
        {
            if (!SignedIn) return NeedSignIn();
            if (!Can(vehicleId, HouseholdPermission.Edit)) return Json(OperationResponse.Failed("Access Denied"));
            var driver = OnwardJob.OneLine(name, 40);
            if (driver.Length == 0) return Json(OperationResponse.Failed("Enter the driver’s name."));
            var number = OnwardSms.Phone(phone);
            if (number is null) return Json(OperationResponse.Failed("Enter a 10-digit mobile number."));
            var methods = new[] { "Asked in person", "Asked by phone", "Signed work order", "Driver texted the shop" };
            if (!agreed || !methods.Contains(how)) return Json(OperationResponse.Failed("Record that the driver agreed to texts, and how."));
            var others = _texting.AllContacts().Where(c => c.Phone == number && c.VehicleId != vehicleId);
            if (others.Any(c => !Can(c.VehicleId, HouseholdPermission.Edit)))
                return Json(OperationResponse.Failed("That number belongs to a vehicle you can’t access."));
            _texting.SaveContact(new OnwardContact(vehicleId, driver, number, DateTime.UtcNow, User.Identity?.Name ?? "", how!));
            return Json(OperationResponse.Succeed(string.Empty));
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public IActionResult RemoveContact(int vehicleId)
        {
            if (!SignedIn) return NeedSignIn();
            if (!Can(vehicleId, HouseholdPermission.Edit)) return Json(OperationResponse.Failed("Access Denied"));
            _texting.RemoveContact(vehicleId);
            return Json(OperationResponse.Succeed(string.Empty));
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public IActionResult OptOut(int vehicleId)
        {
            if (!SignedIn) return NeedSignIn();
            var contact = Can(vehicleId, HouseholdPermission.Edit) ? _texting.Contact(vehicleId) : null;
            if (contact is null) return Json(OperationResponse.Failed("Access Denied"));
            _texting.OptOut(contact.Phone, User.Identity?.Name ?? "Staff");
            return Json(OperationResponse.Succeed(string.Empty));
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Send(int vehicleId, string? body, Guid requestId)
        {
            if (!SignedIn) return NeedSignIn();
            var contact = Can(vehicleId, HouseholdPermission.Edit) ? _texting.Contact(vehicleId) : null;
            if (contact is null) return Json(OperationResponse.Failed("Add the driver’s number first, or ask for access."));
            if (!CanSee(contact.Phone, _texting.AllContacts(), _texting.AllMessages(), HouseholdPermission.Edit))
                return Json(OperationResponse.Failed("This number is shared with a vehicle you can’t access."));
            var result = await _texting.Send(vehicleId, body, requestId, User.Identity?.Name ?? "", DateTime.UtcNow);
            return Json(new { success = result.Ok, message = result.Message, recorded = result.Text is not null });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public IActionResult MarkRead(string id)
        {
            if (!SignedIn) return NeedSignIn();
            var messages = _texting.AllMessages();
            var phone = messages.Select(m => m.Phone).Distinct().FirstOrDefault(p => OnwardSms.ThreadId(p) == id);
            if (phone is not null && CanSee(phone, _texting.AllContacts(), messages, HouseholdPermission.View))
                _texting.MarkRead(phone);
            return Json(OperationResponse.Succeed(string.Empty));
        }
    }
}
