# Texting drivers

Staff can text a driver from a job on the shop floor, and replies come back into the same conversation. It is off until every step below is done.

## Before you start

1. **Turn on sign-in.** Settings → Admin → Enable Authentication, then restart. Texting stays closed without it.
2. **Use a paid Twilio account.** Trial accounts can only text numbers you have verified and can't register for US texting.
3. **Register your number.** US local numbers need [A2P 10DLC registration](https://www.twilio.com/docs/messaging/compliance/a2p-10dlc); a toll-free number needs toll-free verification. Carriers block unregistered traffic. Registration asks for your privacy policy and terms pages.

## Variables

Add these to the host (Railway: the service's Variables tab). Never put the token in GitHub or chat.

| Variable | Value |
| --- | --- |
| `ONWARD_SMS_ENABLED` | `true` |
| `ONWARD_SMS_ACCOUNT_SID` | Account SID, starts `AC` |
| `ONWARD_SMS_AUTH_TOKEN` | Auth Token (seal it) |
| `ONWARD_SMS_FROM` | Your Twilio number, like `+14155550100`. Or set `ONWARD_SMS_MESSAGING_SERVICE_SID` instead |
| `ONWARD_SMS_PUBLIC_URL` | This site's address, like `https://your-site.up.railway.app` |
| `ONWARD_SMS_SHOP_NAME` | The name drivers know you by |
| `ONWARD_SMS_TIME_ZONE` | Like `America/Los_Angeles` |

## Replies

In Twilio, open the number (or Messaging Service) and set the incoming message webhook to `<your address>/OnwardTextHook/Inbound`, method HTTP POST. Delivery status needs no setup.

## Rules the app enforces

- A driver's number, and how they agreed, are recorded before the first text.
- STOP and similar replies block the number on every vehicle until the driver replies START.
- Texts go out from 8 AM to 8 PM shop time, at most 10 per number and 200 per shop in 24 hours.
- A send that can't be confirmed is shown as not confirmed and is never retried automatically.
- Run one app instance. Back up the database as usual; consent and opt-outs live in it.

## First live check

Add your own mobile number to a test vehicle, send one text, confirm it arrives and shows **Delivered**, reply, then reply STOP and confirm the app blocks further texts.
