# Test Twilio trial SMS to your own phone

Use this only in the empty **staging** environment. This is separate from the local reminder simulation and from the optional legacy Twilio test-credentials check.

## Railway

1. Pick the Onward service in **staging**, not Production. Use the branch `onward-sms-staging`. Don’t attach the production volume or import customer data. No database or number purchase is required for this one-message check.
2. In the **staging Onward service → Variables**, add:

   | Variable | Value |
   |---|---|
   | `ONWARD_TWILIO_TRIAL_ENABLED` | `true` |
   | `ONWARD_TWILIO_TRIAL_ACCOUNT_SID` | The Account SID from your limited-trial Twilio account |
   | `ONWARD_TWILIO_TRIAL_AUTH_TOKEN` | The corresponding Auth Token; seal this variable |
   | `ONWARD_TWILIO_TRIAL_TO` | Your own US phone number, verified in the Twilio trial, in `+1` format |
   | `ONWARD_TWILIO_TRIAL_FROM` | The read-only trial sender shown under **From** in Twilio Console → **Try out SMS** for that recipient, with `+` and no spaces; not your phone number |

   Add secrets to [Railway service variables](https://docs.railway.com/variables), not GitHub, chat, or any public frontend. Keep these off Production.
3. Deploy the staging service. If you need a web address, open **Settings → Networking → Generate Domain** for **staging**. Open it and enable sign-in under **Settings → Admin → Enable Authentication**, then sign in as that staging administrator. Use unique credentials and no real shop data.
4. Open **Service Desk → Automations**. The manual button uses Twilio’s built-in appointment reminder and sends a real trial SMS only to the one number you configured. Confirm it is your own and press the button only if you want to send it. No one else is contacted. An accepted response is not proof of delivery; verify the SMS on your phone or in your [Twilio Messaging Logs](https://www.twilio.com/docs/usage/trials/try-out-sms#messaging-logs).

Onward allows up to 20 manual attempts per staging data lifetime and never retries automatically. An earlier one-attempt marker counts as one if it is still present. A provider rejection or timeout counts as an attempt. If you see a Twilio error number, look it up in [Twilio’s error dictionary](https://www.twilio.com/docs/api/errors) or check Messaging Logs before trying again. If Twilio accepted a request, check its delivery status before sending another text. Redeploying without persistent staging storage may reset the counter. Run one replica for this test. Turn off the trial flag after verifying delivery. Trial accounts use the provider’s template text, not the live Onward draft.

No customer messaging, scheduling, provider webhooks, or production changes are part of this test.

If the app reports a rejection, send support just the numeric Twilio code or HTTP status, not your token, Account SID, or full phone number. The legacy probe does not test delivery and is not a substitute for the new trial send.
