# Test the texting API without sending an SMS

Onward's existing reminder simulation is local. The optional Twilio connection check is a separate, manual test behind administrator sign-in. It never accepts a customer number or a message to send.

**New Twilio trial accounts:** Start with [Try out SMS](https://www.twilio.com/docs/usage/trials/try-out-sms) in the Twilio Console. Send a built-in appointment reminder to your own verified phone. This checks Twilio delivery, not Onward. The [new Twilio Console cannot create legacy test credentials](https://www.twilio.com/docs/iam/test-credentials). If you do not already have a Test Account SID and Test Auth Token, skip the Railway connection check below. Do not use live credentials in their place.

## Railway setup with existing legacy test credentials

1. Use a [separate Railway staging environment](https://docs.railway.com/environments) with a fresh service data volume and no customer records. Deploy this branch there and enable Onward sign-in; make sure signed-out visitors cannot open the automation planner. Keep production configuration and access unchanged.
2. In the Twilio Console, open [Test Credentials](https://www.twilio.com/docs/iam/test-credentials). Use the **test** Account SID and **test** Auth Token, not the live credentials.
3. In Railway, select the **staging Onward service → Variables**. Add the following as server-side variables, seal the token, then [deploy the staged changes](https://docs.railway.com/variables). Keep the values out of GitHub, application settings files, and chat.

| Variable | Value |
|---|---|
| `ONWARD_TWILIO_TEST_ENABLED` | `true` |
| `ONWARD_TWILIO_TEST_ACCOUNT_SID` | Your Twilio **test** Account SID |
| `ONWARD_TWILIO_TEST_AUTH_TOKEN` | Your Twilio **test** Auth Token |

4. Sign in as the staging administrator. Open **Service Desk → Automations** and click **Check Twilio connection**. It should return the expected simulated rejection (Twilio code `21614`). The fixed test destination deliberately cannot receive SMS, so a pass verifies the test API path, not carrier delivery. The independent local planner needs no provider.

Leave live delivery off. Before any real shop pilot, choose an approved sender and have the shop review consent, STOP opt-outs, quiet hours, duplicate protection, and the first internal test. A US local long-code sender needs [A2P 10DLC registration](https://www.twilio.com/docs/messaging/compliance/a2p-10dlc). Do not buy a number for the connection check.
