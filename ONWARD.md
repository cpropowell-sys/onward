# Onward pilot

Use this branch as the Railway GitHub source. The upstream Compose file pulls stock LubeLogger and will skip these changes.

1. Build the root Dockerfile. Use a single replica and attach a persistent volume at `/App/data`. Set `HOME=/App/data` to keep the ASP.NET key ring on the volume. Use port 8080.
2. Keep access private during setup. From a trusted connection enable authentication in Settings, create the administrator and verify that signed-out visitors cannot read vehicles. Keep credentials out of source control.
3. Create a test vehicle, open Reminders and add a blank reminder. Choose a template and enter the shop address or booking link. Apply, set a date or odometer target and save. Reopen it and verify the notes, then restart the service to check persistence.
4. Configure SMTP and a scheduled reminder job separately. Check the actual email with a test account before relying on it. Templates populate notes, not outbound messages. No SMS provider is configured.

Use one shop per instance until tenant isolation is implemented. Back up the volume before upgrades. See the upstream LICENSE for LubeLogger attribution.


## Shop floor

**Shop floor** (`/OnwardFloor`) is the mechanic's screen. Bookmark it, or add it to the home screen of a bay phone or tablet. It lists every open planner job across the shop's vehicles. A mechanic can start a job, flag it as waiting, add notes and photos, record what the vehicle takes, add due services to the visit and finish with an odometer reading. Finishing creates the usual service history entry.

Waiting status and the mechanic's name are kept as labelled lines in the job notes, and vehicle specs as vehicle extra fields, so no migration is needed. Job notes are copied into service history. Without sign-in, the mechanic's name is remembered only on that device.

Set the `TZ` variable on the host (for example `America/Los_Angeles`). Otherwise finished work is dated by the server clock, which is usually UTC.

## Owner-style reminder preview

From **Service desk → Review**, add the driver's first name for the current draft. In **Shop voice and service video**, set an optional owner name, choose a writing style, and optionally add a shop-approved HTTPS video link for the selected service. Review or edit the exact text before clicking **Copy text**. Nothing sends automatically. Saved shop defaults and video links are local to this browser; the driver's name and edited draft are not saved.

### Before adding SMS delivery

Use a verified shop sender, record customer opt-in and opt-outs, apply the customer's local quiet hours, and recheck whether the service is booked, completed, or no longer due. Make retries idempotent, log delivery, and test with approved internal numbers before any customer rollout. No SMS integration or schedule is enabled by this preview.

## Automation planner: synthetic pilot

**Service Desk → Automations** is visible to the root operator when app sign-in is enabled. The planner runs predefined sample outcomes immediately or on a 15-second background poll after the selected delay. It saves only scenario, schedule, and result to `data/onward/dry-run-plans.json`, with a 120-record limit, duplicate request protection, and a clear-finished action. Cancel pending runs from History. Use one replica and the existing persistent volume. To pause the pilot, set `ONWARD_DISABLE_DRY_RUN=true`; workers and endpoints then stop processing. This is not a production SMS outbox and cannot transmit any message.

Release sequence:
1. Read the deployment status for the exact commit. Sign in as the root operator and verify Service Desk → Automations. Confirm signed-out and non-root users cannot get to the planner.
2. Run Due, Opted Out, Quiet Hours and Booked samples, then schedule a one-minute sample. After the due time, refresh results. Restart against the same volume, then confirm history persists. Do not use real driver data for these checks.
3. Before any delivery integration, select the pilot shop and verified sender. Use a separate provider test environment. Add durable customer and service-cycle IDs, recorded consent and suppression/opt-outs, a recheck before queueing and before transmission, quiet hours in the customer's time zone, rate caps, and monitored delivery. Keep live sending and customer enrollment off until explicitly approved.

Driver texting from the shop floor is manual and one at a time. Setup and rules are in [TEXTING.md](TEXTING.md). Automated or scheduled sending is still not built.
