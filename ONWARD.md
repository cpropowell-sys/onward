# Onward pilot

Use this branch as the Railway GitHub source. The upstream Compose file pulls stock LubeLogger and will skip these changes.

1. Build the root Dockerfile. Use a single replica and attach a persistent volume at `/App/data`. Set `HOME=/App/data` to keep the ASP.NET key ring on the volume. Use port 8080.
2. Keep access private during setup. From a trusted connection enable authentication in Settings, create the administrator and verify that signed-out visitors cannot read vehicles. Keep credentials out of source control.
3. Create a test vehicle, open Reminders and add a blank reminder. Choose a template and enter the shop address or booking link. Apply, set a date or odometer target and save. Reopen it and verify the notes, then restart the service to check persistence.
4. Configure SMTP and a scheduled reminder job separately. Check the actual email with a test account before relying on it. Templates populate notes, not outbound messages. No SMS provider is configured.

Use one shop per instance until tenant isolation is implemented. Back up the volume before upgrades. See the upstream LICENSE for LubeLogger attribution.


## Owner-style reminder preview

From **Service desk → Review**, add the driver's first name for the current draft. In **Shop voice and service video**, set an optional owner name, choose a writing style, and optionally add a shop-approved HTTPS video link for the selected service. Review or edit the exact text before clicking **Copy text**. Nothing sends automatically. Saved shop defaults and video links are local to this browser; the driver's name and edited draft are not saved.

### Before adding SMS delivery

Use a verified shop sender, record customer opt-in and opt-outs, apply the customer's local quiet hours, and recheck whether the service is booked, completed, or no longer due. Make retries idempotent, log delivery, and test with approved internal numbers before any customer rollout. No SMS integration or schedule is enabled by this preview.
