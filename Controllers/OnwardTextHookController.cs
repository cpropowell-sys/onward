using CarCareTracker.Helper;
using CarCareTracker.Logic;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CarCareTracker.Controllers
{
    // Twilio calls these. There is no session; every request must carry a valid signature.
    [AllowAnonymous]
    [IgnoreAntiforgeryToken]
    public class OnwardTextHookController : Controller
    {
        private readonly OnwardTexting _texting;
        public OnwardTextHookController(OnwardTexting texting) => _texting = texting;

        private async Task<IFormCollection?> Verified()
        {
            var settings = _texting.Settings;
            if (!settings.Ready || !Request.HasFormContentType) return null;
            var form = await Request.ReadFormAsync();
            // Sign the public address Twilio used, not the address seen behind the proxy.
            var expected = OnwardSms.Signature(settings.AuthToken, settings.PublicUrl + Request.Path + Request.QueryString,
                form.Select(x => new KeyValuePair<string, string>(x.Key, x.Value.ToString())));
            if (!OnwardSms.SignatureMatches(expected, Request.Headers["X-Twilio-Signature"].FirstOrDefault())) return null;
            return form["AccountSid"].ToString() == settings.AccountSid ? form : null;
        }

        [HttpPost]
        [RequestSizeLimit(65536)]
        public async Task<IActionResult> Inbound()
        {
            var form = await Verified();
            if (form is null) return StatusCode(403);
            var sid = form["MessageSid"].ToString();
            var from = form["From"].ToString();
            if (sid.Length == 0 || sid.Length > 64 || from.Length == 0 || from.Length > 32) return BadRequest();
            _texting.Receive(sid, from, form["Body"].ToString(), form["OptOutType"].ToString());
            return Content("<?xml version=\"1.0\" encoding=\"UTF-8\"?><Response></Response>", "text/xml");
        }

        [HttpPost]
        [RequestSizeLimit(65536)]
        public async Task<IActionResult> Status(string? m)
        {
            var form = await Verified();
            if (form is null) return StatusCode(403);
            var status = form["MessageStatus"].ToString();
            if (m is null || OnwardSms.Rank(status) < 0) return Ok();
            int.TryParse(form["ErrorCode"].ToString(), out var code);
            if (code == 21610) _texting.OptOut(OnwardSms.Phone(form["To"].ToString()) ?? form["To"].ToString(), "Twilio");
            await _texting.Update(m, form["MessageSid"].ToString(), status, code);
            return Ok();
        }
    }
}
